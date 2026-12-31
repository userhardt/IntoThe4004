// =====================================================================
//  Importador das máscaras do Intel 4004 (4004.com / L. Kintli)
//
//  Entrada : i4004-{diffusion,poly,metal,vias,contacts}.bmp (1 bit, 1968 x 2706)
//  Saída   : data/masks.json (retângulos, binário em base64 por camada, com dono = nó ou transistor)
//            data/netlist.json (transistores, nós, pads)
//
//  Extração:
//    porta (canal)     = poly ∧ difusão ∧ ¬contato_enterrado
//    difusão condutora = difusão ∧ ¬porta
//    nós               = componentes conexos (4-vizinhança) de metal, poly e
//                        difusão condutora, unidos por vias (metal↔poly/difusão)
//                        e contatos enterrados (poly↔difusão)
//    dispositivos      = componentes conexos de porta; os terminais são os nós
//                        de difusão condutora vizinhos
//
//  A imagem é girada 90° no sentido horário: assim o aviso de copyright e os
//  registradores de índice ficam no canto inferior direito e a ordem dos pads
//  coincide com a dos pinos do DIP visto de cima.
//  Compatível com o compilador C# 5 do Windows PowerShell 5.1.
// =====================================================================
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

public static class MaskImporter {
    static int W, H;           // imagem original
    static int RW, RH;         // imagem girada (RW = H, RH = W)

    static bool[] LoadMask(string path) {
        using (var bmp = new Bitmap(path)) {
            W = bmp.Width; H = bmp.Height;
            var data = bmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            var buf = new int[W * H];
            for (int y = 0; y < H; y++) Marshal.Copy(new IntPtr(data.Scan0.ToInt64() + (long)y * data.Stride), buf, y * W, W);
            bmp.UnlockBits(data);
            // gira 90° horário: (u, v) = (H-1-y, x)
            RW = H; RH = W;
            var on = new bool[RW * RH];
            long cnt = 0;
            for (int y = 0; y < H; y++)
                for (int x = 0; x < W; x++) {
                    bool b = (buf[y * W + x] & 0xFF) < 128;
                    int u = H - 1 - y, v = x;
                    on[v * RW + u] = b;
                    if (b) cnt++;
                }
            if (cnt > (long)RW * RH / 2) for (int i = 0; i < on.Length; i++) on[i] = !on[i];
            return on;
        }
    }

    // rotula componentes conexos (4-vizinhança); devolve o número de componentes
    static int Label(bool[] m, int[] lab) {
        for (int i = 0; i < lab.Length; i++) lab[i] = -1;
        var stack = new int[RW * RH];
        int n = 0;
        for (int i = 0; i < m.Length; i++) {
            if (!m[i] || lab[i] >= 0) continue;
            int sp = 0; stack[sp++] = i; lab[i] = n;
            while (sp > 0) {
                int p = stack[--sp];
                int x = p % RW, y = p / RW;
                if (x > 0 && m[p - 1] && lab[p - 1] < 0) { lab[p - 1] = n; stack[sp++] = p - 1; }
                if (x < RW - 1 && m[p + 1] && lab[p + 1] < 0) { lab[p + 1] = n; stack[sp++] = p + 1; }
                if (y > 0 && m[p - RW] && lab[p - RW] < 0) { lab[p - RW] = n; stack[sp++] = p - RW; }
                if (y < RH - 1 && m[p + RW] && lab[p + RW] < 0) { lab[p + RW] = n; stack[sp++] = p + RW; }
            }
            n++;
        }
        return n;
    }

    static int[] parent;
    static int Find(int a) { while (parent[a] != a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
    static void Union(int a, int b) { a = Find(a); b = Find(b); if (a != b) parent[a] = b; }

    // decomposição em retângulos: corridas horizontais fundidas verticalmente
    static List<int[]> Rects(bool[] m, int[] owner) {
        var outList = new List<int[]>();
        var active = new Dictionary<long, int[]>(); // chave (x0, x1, dono) -> retângulo aberto
        for (int y = 0; y <= RH; y++) {
            var next = new Dictionary<long, int[]>();
            if (y < RH) {
                int x = 0;
                while (x < RW) {
                    int i = y * RW + x;
                    if (!m[i]) { x++; continue; }
                    int o = owner[i];
                    int x0 = x;
                    while (x < RW && m[y * RW + x] && owner[y * RW + x] == o) x++;
                    long key = ((long)x0 << 40) | ((long)x << 24) | (uint)(o & 0xFFFFFF);
                    int[] r;
                    if (active.TryGetValue(key, out r)) { r[3] = y + 1; active.Remove(key); }
                    else r = new int[] { x0, y, x, y + 1, o };
                    next[key] = r;
                }
            }
            foreach (var r in active.Values) outList.Add(r);
            active = next;
        }
        return outList;
    }

    public static string Run(string dir, string outDir) {
        var diff = LoadMask(Path.Combine(dir, "i4004-diffusion.bmp"));
        var poly = LoadMask(Path.Combine(dir, "i4004-poly.bmp"));
        var metal = LoadMask(Path.Combine(dir, "i4004-metal.bmp"));
        var vias = LoadMask(Path.Combine(dir, "i4004-vias.bmp"));
        var cont = LoadMask(Path.Combine(dir, "i4004-contacts.bmp"));
        int N = RW * RH;

        var gate = new bool[N];
        var cdiff = new bool[N];
        for (int i = 0; i < N; i++) {
            gate[i] = poly[i] && diff[i] && !cont[i];
            cdiff[i] = diff[i] && !gate[i];
        }
        var lm = new int[N]; int nm = Label(metal, lm);
        var lp = new int[N]; int np = Label(poly, lp);
        var ld = new int[N]; int nd = Label(cdiff, ld);
        var lg = new int[N]; int ng = Label(gate, lg);

        int offP = nm, offD = nm + np, total = nm + np + nd;
        parent = new int[total];
        for (int i = 0; i < total; i++) parent[i] = i;
        for (int i = 0; i < N; i++) {
            if (vias[i] && metal[i]) {
                if (poly[i] && !gate[i]) Union(lm[i], offP + lp[i]);
                if (cdiff[i]) Union(lm[i], offD + ld[i]);
            }
            if (cont[i] && poly[i] && cdiff[i]) Union(offP + lp[i], offD + ld[i]);
        }
        // numeração compacta dos nós
        var netOf = new int[total];
        var rootId = new Dictionary<int, int>();
        for (int i = 0; i < total; i++) {
            int r = Find(i); int id;
            if (!rootId.TryGetValue(r, out id)) { id = rootId.Count; rootId[r] = id; }
            netOf[i] = id;
        }
        int nNets = rootId.Count;
        var netPix = new long[nNets * 3]; // pixels de metal, poly, difusão por nó
        var netBox = new int[nNets * 4];
        for (int i = 0; i < nNets; i++) { netBox[i * 4] = int.MaxValue; netBox[i * 4 + 1] = int.MaxValue; netBox[i * 4 + 2] = -1; netBox[i * 4 + 3] = -1; }

        var ownM = new int[N]; var ownP = new int[N]; var ownD = new int[N]; var ownV = new int[N]; var ownC = new int[N];
        for (int i = 0; i < N; i++) {
            int x = i % RW, y = i / RW;
            int nn = -1;
            if (metal[i]) { nn = netOf[lm[i]]; ownM[i] = nn; netPix[nn * 3]++; Grow(netBox, nn, x, y); }
            if (poly[i]) { int q = netOf[offP + lp[i]]; ownP[i] = q; netPix[q * 3 + 1]++; Grow(netBox, q, x, y); }
            if (cdiff[i]) { int q = netOf[offD + ld[i]]; ownD[i] = q; netPix[q * 3 + 2]++; Grow(netBox, q, x, y); }
            if (vias[i]) ownV[i] = metal[i] ? netOf[lm[i]] : (poly[i] ? netOf[offP + lp[i]] : (cdiff[i] ? netOf[offD + ld[i]] : 0xFFFF));
            if (cont[i]) ownC[i] = poly[i] ? netOf[offP + lp[i]] : (cdiff[i] ? netOf[offD + ld[i]] : 0xFFFF);
        }

        // ---------------- dispositivos (componentes de porta) ----------------
        var tBox = new int[ng * 4]; var tArea = new int[ng]; var tGate = new int[ng];
        var tEdgeH = new int[ng]; var tEdgeV = new int[ng];
        var tTerm = new List<Dictionary<int, int>>();
        for (int t = 0; t < ng; t++) { tBox[t * 4] = int.MaxValue; tBox[t * 4 + 1] = int.MaxValue; tBox[t * 4 + 2] = -1; tBox[t * 4 + 3] = -1; tGate[t] = -1; tTerm.Add(new Dictionary<int, int>()); }
        var gateNetVotes = new Dictionary<long, int>();
        for (int i = 0; i < N; i++) {
            if (!gate[i]) continue;
            int t = lg[i]; int x = i % RW, y = i / RW;
            Grow(tBox, t, x, y); tArea[t]++;
            tGate[t] = netOf[offP + lp[i]];
            int[] nb = { i - 1, i + 1, i - RW, i + RW };
            bool[] okb = { x > 0, x < RW - 1, y > 0, y < RH - 1 };
            for (int k = 0; k < 4; k++) {
                if (!okb[k]) continue;
                int p = nb[k];
                if (!cdiff[p]) continue;
                int dn = netOf[offD + ld[p]];
                int c; tTerm[t].TryGetValue(dn, out c); tTerm[t][dn] = c + 1;
                if (k < 2) tEdgeH[t]++; else tEdgeV[t]++;
            }
        }

        // ---------------- escrita ----------------
        Directory.CreateDirectory(outDir);
        var layers = new List<KeyValuePair<string, List<int[]>>>();
        layers.Add(new KeyValuePair<string, List<int[]>>("diff", Rects(cdiff, ownD)));
        var ownG = new int[N]; for (int i = 0; i < N; i++) ownG[i] = gate[i] ? lg[i] : 0;
        layers.Add(new KeyValuePair<string, List<int[]>>("gate", Rects(gate, ownG)));
        layers.Add(new KeyValuePair<string, List<int[]>>("poly", Rects(poly, ownP)));
        layers.Add(new KeyValuePair<string, List<int[]>>("buried", Rects(cont, ownC)));
        layers.Add(new KeyValuePair<string, List<int[]>>("contact", Rects(vias, ownV)));
        layers.Add(new KeyValuePair<string, List<int[]>>("metal", Rects(metal, ownM)));

        var sb = new StringBuilder();
        var ms = new MemoryStream();
        using (var bw = new BinaryWriter(ms)) {
            bw.Write(0x34303034); // "4004"
            bw.Write((ushort)RW); bw.Write((ushort)RH);
            bw.Write((ushort)layers.Count); bw.Write((ushort)0);
            foreach (var kv in layers) {
                var nameBytes = new byte[8];
                var nb = Encoding.ASCII.GetBytes(kv.Key);
                Array.Copy(nb, nameBytes, Math.Min(8, nb.Length));
                bw.Write(nameBytes);
                bw.Write(kv.Value.Count);
            }
            foreach (var kv in layers) {
                foreach (var r in kv.Value) {
                    bw.Write((ushort)r[0]); bw.Write((ushort)r[1]); bw.Write((ushort)r[2]); bw.Write((ushort)r[3]);
                    bw.Write((ushort)Math.Min(r[4], 0xFFFF));
                }
                sb.AppendFormat("{0}={1} ", kv.Key, kv.Value.Count);
            }
        }
        // masks.json: o mesmo binário em base64 (serve como .json em qualquer hospedagem estática)
        File.WriteAllText(Path.Combine(outDir, "masks.json"), "{\"format\":\"i4004-masks-v1\",\"encoding\":\"base64\",\"data\":\"" + Convert.ToBase64String(ms.ToArray()) + "\"}");

        // netlist.json
        var js = new StringBuilder();
        js.Append("{\"source\":\"4004 masks: (c) Intel Corporation, under Intel's non-commercial Creative Commons license (LICENSE-masks.txt); mask images and analyzer: 4004.com (T. McNerney, L. Kintli), CC BY-NC-SA 3.0; this derived netlist: CC BY-NC-SA 3.0\",");
        js.AppendFormat("\"width\":{0},\"height\":{1},\"umPerPx\":1.5,", RW, RH);
        js.Append("\"devices\":[");
        for (int t = 0; t < ng; t++) {
            if (t > 0) js.Append(',');
            var terms = new List<KeyValuePair<int, int>>(tTerm[t]);
            terms.Sort((a, b) => b.Value.CompareTo(a.Value));
            js.AppendFormat("[{0},{1},{2},{3},{4},{5},{6},{7},[", tBox[t * 4], tBox[t * 4 + 1], tBox[t * 4 + 2] + 1, tBox[t * 4 + 3] + 1, tArea[t], tEdgeH[t], tEdgeV[t], tGate[t]);
            for (int k = 0; k < terms.Count; k++) { if (k > 0) js.Append(','); js.AppendFormat("{0},{1}", terms[k].Key, terms[k].Value); }
            js.Append("]]");
        }
        js.Append("],\"nets\":[");
        for (int n = 0; n < nNets; n++) {
            if (n > 0) js.Append(',');
            js.AppendFormat("[{0},{1},{2},{3},{4},{5},{6}]", netPix[n * 3], netPix[n * 3 + 1], netPix[n * 3 + 2], netBox[n * 4], netBox[n * 4 + 1], netBox[n * 4 + 2] + 1, netBox[n * 4 + 3] + 1);
        }
        js.Append("]}");
        File.WriteAllText(Path.Combine(outDir, "netlist.json"), js.ToString());

        return String.Format("{0}x{1} | metal comps={2} poly={3} cdiff={4} gates={5} nets={6} | rects: {7}", RW, RH, nm, np, nd, ng, nNets, sb.ToString());
    }

    static void Grow(int[] box, int i, int x, int y) {
        if (x < box[i * 4]) box[i * 4] = x;
        if (y < box[i * 4 + 1]) box[i * 4 + 1] = y;
        if (x > box[i * 4 + 2]) box[i * 4 + 2] = x;
        if (y > box[i * 4 + 3]) box[i * 4 + 3] = y;
    }
}
