package io.github.tomorekey.tsugihagirobo;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * ゲームの中身（assets/www）の自動更新。試し用のアプリ（TEST版）だけで使う。Androidの機能は使わないので、パソコンでもテストできる（tools/test_updater.py）。
 *
 * 一覧（app.txt。tools/app_files.py が作る）の形:  1行目から「at 時こく」「ver 版」「shell 番号」、そのあと「file 指紋 大きさ 名前」が1つずつ。
 * 取ったファイルは、指紋（SHA-256）を名前にして files/ に置く。全部がそろってから一覧を入れ替えるので、とちゅうで切れても、いまの版のまま動く。
 */
final class Updater {
    /** APKの中のファイルを開く */
    interface Apk { InputStream open(String name) throws IOException; }
    /** 取った数を知らせる */
    interface Step { void at(int done, int all); }

    /** アプリの外側（Java）の版。新しい機能を足して、ゲームがそれを必要とするようになったら、1つ上げる */
    static final int SHELL = 1;
    static final int SAME = 0, READY = 1, OLD_SHELL = 2, FAIL = 3;
    private static final int TRIES = 2;
    private static final long MAX_FILE = 64L << 20;

    static final class List_ {
        long at; int shell; String ver = "", text;
        final Map<String, String> hash = new TreeMap<String, String>();
        final Map<String, Long> size = new TreeMap<String, Long>();
    }

    private final File dir;
    private final Apk apk;
    private final String from;   // 取りに行く所。空なら、更新しない
    private final List_ base;
    private List_ now;
    /** うまくいかなかったときの理由。画面に出す */
    volatile String why = "";
    Step step;

    Updater(File dir, Apk apk, String from) throws IOException {
        this.dir = dir; this.apk = apk; this.from = from;
        base = parse(text(apk.open("app.txt")));
        now = base;
        new File(dir, "files").mkdirs();
    }

    /** ページを読みこむたびに呼ぶ。そろっている中でいちばん新しい版に決める。2回続けて起動しきれなかった版は、捨ててAPKの中身にもどす */
    synchronized String pick() {
        now = base;
        List_ l = saved();
        if (l == null) return now.ver;
        int n = (int) number(read("tries"));
        if (n >= TRIES) { write("bad", String.valueOf(l.at)); drop(); return now.ver; }
        write("tries", String.valueOf(n + 1));
        now = l;
        return now.ver;
    }

    /** 起動しきれた */
    synchronized void ok() { new File(dir, "tries").delete(); }

    synchronized InputStream open(String name) throws IOException {
        String h = now.hash.get(name);
        if (h == null) throw new IOException(name);
        return h.equals(base.hash.get(name)) ? apk.open(name) : new FileInputStream(blob(h));
    }

    /** 新しい版を調べて、あれば取る。時間がかかるので、画面とは別の流れで呼ぶ */
    int check() {
        if (from.isEmpty()) return SAME;
        why = "";
        try {
            List_ l = parse(text(get(from + "app.txt?t=" + System.currentTimeMillis())));
            List_ s; synchronized (this) { s = saved(); }
            if (l.at <= base.at || s != null && l.at <= s.at || l.at <= number(read("bad"))) return SAME;
            if (l.shell > SHELL) return OLD_SHELL;
            write("next.txt", l.text);   // 取りかけの一覧。とちゅうで閉じても、取った分を消さずに続きから取る
            List<String> want = new ArrayList<String>();
            for (Map.Entry<String, String> e : l.hash.entrySet()) if (!e.getValue().equals(base.hash.get(e.getKey())) && blob(e.getValue()).length() != l.size.get(e.getKey())) want.add(e.getKey());
            int done = 0, bad = 0;
            for (String n : want) {
                // 1つだめでも、ほかは取っておく。続けて3つだめなら、電波がないとみてやめる
                try { fetch(from + n + "?v=" + l.hash.get(n).substring(0, 8), l.hash.get(n), l.size.get(n)); done++; bad = 0; }
                catch (IOException e) { why = name(e) + " " + n; if (++bad >= 3) return FAIL; }
                if (step != null) step.at(done, want.size());
            }
            if (done < want.size()) return FAIL;
            synchronized (this) { new File(dir, "tries").delete(); if (!write("app.txt", l.text)) { why = "write"; return FAIL; } new File(dir, "next.txt").delete(); }
            return READY;
        } catch (IOException e) { why = name(e); return FAIL; }
        catch (RuntimeException e) { why = name(e); return FAIL; }
    }

    private static String name(Exception e) { return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ":" + e.getMessage()); }

    /** もう使わないファイルを消す（取りかけの版の分は残す）。起動したときに、1回だけ呼ぶ */
    synchronized void clean() {
        Set<String> keep = new HashSet<String>(now.hash.values());
        List_ s = saved(); if (s != null) keep.addAll(s.hash.values());
        try { keep.addAll(parse(read("next.txt")).hash.values()); } catch (IOException e) { /* 取りかけはない */ }
        File[] a = new File(dir, "files").listFiles();
        if (a != null) for (File f : a) if (!keep.contains(f.getName())) f.delete();
    }

    /** 取ってある版。APKのほうが新しいときと、ファイルが足りないときは、使わない */
    private List_ saved() {
        String t = read("app.txt");
        if (t.isEmpty()) return null;
        try {
            List_ l = parse(t);
            boolean good = l.at > base.at && l.shell <= SHELL;
            for (Map.Entry<String, String> e : l.hash.entrySet()) good = good && (e.getValue().equals(base.hash.get(e.getKey())) || blob(e.getValue()).length() == l.size.get(e.getKey()));
            if (good) return l;
        } catch (IOException e) { /* こわれた一覧。捨てる */ }
        drop();
        return null;
    }

    private void drop() { new File(dir, "app.txt").delete(); new File(dir, "tries").delete(); }
    private File blob(String h) { return new File(new File(dir, "files"), h); }

    static List_ parse(String t) throws IOException {
        List_ l = new List_(); l.text = t;
        BufferedReader r = new BufferedReader(new StringReader(t));
        try {
            for (String s = r.readLine(); s != null; s = r.readLine()) {
                String[] a = s.split(" ", 2);
                if (a[0].equals("at")) l.at = Long.parseLong(a[1]);
                else if (a[0].equals("ver")) l.ver = a[1];
                else if (a[0].equals("shell")) l.shell = Integer.parseInt(a[1]);
                else if (a[0].equals("file")) {
                    String[] f = a[1].split(" ", 3); long n = Long.parseLong(f[1]);
                    if (!f[0].matches("[0-9a-f]{64}") || !f[2].matches("[A-Za-z0-9_][\\w./-]*") || f[2].contains("..") || n < 0 || n > MAX_FILE) throw new IOException("bad line");
                    l.hash.put(f[2], f[0]); l.size.put(f[2], n);
                } else throw new IOException("bad line");
            }
        } catch (RuntimeException e) { throw new IOException("bad list"); }
        if (l.at <= 0 || l.shell <= 0 || !l.hash.containsKey("index.html")) throw new IOException("bad list");
        return l;
    }

    private static InputStream get(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(20000); c.setUseCaches(false);
        c.setInstanceFollowRedirects(false);   // ほかの住所へは行かない
        int k = c.getResponseCode();
        if (k != 200) { c.disconnect(); throw new IOException("http " + k); }
        return c.getInputStream();
    }

    /** 1つ取って、大きさと指紋を確かめてから置く */
    private void fetch(String url, String hash, long size) throws IOException {
        File tmp = new File(dir, "get.tmp");
        InputStream in = get(url);
        try {
            MessageDigest d; try { d = MessageDigest.getInstance("SHA-256"); } catch (java.security.GeneralSecurityException e) { throw new IOException("sha"); }
            FileOutputStream o = new FileOutputStream(tmp); long n = 0;
            try {
                byte[] b = new byte[65536];
                for (int k = in.read(b); k >= 0; k = in.read(b)) { n += k; if (n > size) throw new IOException("size"); d.update(b, 0, k); o.write(b, 0, k); }
                o.getFD().sync();
            } finally { o.close(); }
            StringBuilder h = new StringBuilder(); for (byte x : d.digest()) h.append(String.format("%02x", x & 255));
            if (n != size || !h.toString().equals(hash) || !tmp.renameTo(blob(hash))) throw new IOException("hash");
        } finally { in.close(); tmp.delete(); }
    }

    private static String text(InputStream in) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384];
            for (int k = in.read(b); k >= 0; k = in.read(b)) { o.write(b, 0, k); if (o.size() > 1 << 20) throw new IOException("long"); }
            return o.toString("UTF-8");
        } finally { in.close(); }
    }
    private String read(String name) { try { return text(new FileInputStream(new File(dir, name))); } catch (IOException e) { return ""; } }
    private boolean write(String name, String s) {
        File t = new File(dir, name + ".tmp");
        try { FileOutputStream o = new FileOutputStream(t); try { o.write(s.getBytes("UTF-8")); o.getFD().sync(); } finally { o.close(); } return t.renameTo(new File(dir, name)); } catch (IOException e) { return false; }
    }
    private static long number(String s) { try { return Long.parseLong(s.trim()); } catch (NumberFormatException e) { return 0; } }
}
