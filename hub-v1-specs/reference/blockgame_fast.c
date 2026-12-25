
// Fast bitboard kernel for [Block game — name TBD] bots. Board = 8 bytes (row masks). Compile:
// gcc -O2 -shared -fPIC -o blockgame_fast.so blockgame_fast.c
#include <stdint.h>
#include <string.h>

#define NP 53
#define MAXPL 64

static int PW[NP], PH[NP], PS[NP];
static uint8_t PRM[NP][5];   /* pieces are up to 5 rows tall (I5_1) */
static int ready = 0;

void mf_init(const int *w, const int *h, const int *s, const uint8_t *rm) {
    for (int i = 0; i < NP; i++) { PW[i] = w[i]; PH[i] = h[i]; PS[i] = s[i]; for (int k = 0; k < 5; k++) PRM[i][k] = rm[i*5+k]; }
    ready = 1;
}

static inline int pc8(uint8_t x) { return __builtin_popcount(x); }

static inline int fits(const uint8_t *b, int pi, int r, int c) {
    for (int k = 0; k < PH[pi]; k++) if (b[r+k] & (uint8_t)(PRM[pi][k] << c)) return 0;
    return 1;
}
static inline int any_fit(const uint8_t *b, int pi) {
    for (int r = 0; r + PH[pi] <= 8; r++) for (int c = 0; c + PW[pi] <= 8; c++) if (fits(b, pi, r, c)) return 1;
    return 0;
}

// place; writes resulting board (after clears) to out; returns lines cleared; *bloom_out = dewdrop cells cleared
static int apply(const uint8_t *b, const uint8_t *dew, int pi, int r, int c, uint8_t *out, uint8_t *dew_out, int *bloom_out) {
    memcpy(out, b, 8);
    for (int k = 0; k < PH[pi]; k++) out[r+k] |= (uint8_t)(PRM[pi][k] << c);
    uint8_t rowfull = 0, colmask = 0xFF;
    for (int i = 0; i < 8; i++) { if (out[i] == 0xFF) rowfull |= (uint8_t)(1 << i); colmask &= out[i]; }
    int lines = pc8(rowfull) + pc8(colmask);
    int bloom = 0;
    if (lines) {
        for (int i = 0; i < 8; i++) {
            uint8_t m = (uint8_t)(((rowfull >> i) & 1) ? 0xFF : colmask);
            bloom += pc8(dew[i] & out[i] & m);
            dew_out[i] = dew[i] & ~m;
            out[i] &= ~m;
        }
    } else memcpy(dew_out, dew, 8);
    *bloom_out = bloom;
    return lines;
}

static double board_eval(const uint8_t *b) {
    uint8_t colmask[8]; int empty = 0, holes = 0, trans = 0;
    uint8_t cols = 0; for (int i = 0; i < 8; i++) cols |= b[i];
    for (int i = 0; i < 8; i++) empty += 8 - pc8(b[i]);
    // row transitions & isolated holes
    for (int r = 0; r < 8; r++) {
        int prev = 1; // border counts as filled
        for (int c = 0; c < 8; c++) { int v = (b[r] >> c) & 1; if (v != prev) trans++; prev = v; }
        if (!prev) trans++;
        for (int c = 0; c < 8; c++) if (!((b[r] >> c) & 1)) {
            int l = (c == 0) || ((b[r] >> (c-1)) & 1), rr = (c == 7) || ((b[r] >> (c+1)) & 1);
            int u = (r == 0) || ((b[r-1] >> c) & 1), d = (r == 7) || ((b[r+1] >> c) & 1);
            if (l && rr && u && d) holes++;
        }
    }
    for (int c = 0; c < 8; c++) {
        int prev = 1;
        for (int r = 0; r < 8; r++) { int v = (b[r] >> c) & 1; if (v != prev) trans++; prev = v; }
        if (!prev) trans++;
    }
    // big-piece fit counts (3x3 and 1x5 / 5x1): indices passed via globals
    return 0.35 * empty - 1.1 * trans - 3.0 * holes;
}

// weights
static double W_STRAND = 40.0;
static double W_SCORE = 1.0, W_EMPTY = 0.35, W_TRANS = 1.1, W_HOLES = 3.0, W_BIG = 1.5;
void mf_strand(double x) { W_STRAND = x; }
void mf_weights(double ws, double we, double wt, double wh, double wb) { W_SCORE = ws; W_EMPTY = we; W_TRANS = wt; W_HOLES = wh; W_BIG = wb; }

static int BIGS[3]; static int NBIG = 0;
void mf_bigs(const int *ids, int n) { NBIG = n; for (int i = 0; i < n; i++) BIGS[i] = ids[i]; }

static double eval_full(const uint8_t *b) {
    double e = 0; int empty = 0, holes = 0, trans = 0;
    for (int i = 0; i < 8; i++) empty += 8 - pc8(b[i]);
    for (int r = 0; r < 8; r++) {
        int prev = 1;
        for (int c = 0; c < 8; c++) { int v = (b[r] >> c) & 1; if (v != prev) trans++; prev = v; }
        if (!prev) trans++;
        for (int c = 0; c < 8; c++) if (!((b[r] >> c) & 1)) {
            int l = (c == 0) || ((b[r] >> (c-1)) & 1), rr = (c == 7) || ((b[r] >> (c+1)) & 1);
            int u = (r == 0) || ((b[r-1] >> c) & 1), d = (r == 7) || ((b[r+1] >> c) & 1);
            if (l && rr && u && d) holes++;
        }
    }
    for (int c = 0; c < 8; c++) {
        int prev = 1;
        for (int r = 0; r < 8; r++) { int v = (b[r] >> c) & 1; if (v != prev) trans++; prev = v; }
        if (!prev) trans++;
    }
    int big = 0;
    for (int i = 0; i < NBIG; i++) big += any_fit(b, BIGS[i]);
    return W_EMPTY * empty - W_TRANS * trans - W_HOLES * holes + W_BIG * big;
}

static const int MULTI[7] = {0, 0, 20, 60, 120, 200, 300};
static inline double cmult(int combo) { double m = 1.0 + 0.5 * (combo - 1); return m > 4.0 ? 4.0 : m; }

// gain of a placement, given combo state before it; updates combo
static int gain_of(int size, int lines, int bloom, int board_empty_after, int *combo) {
    int g = size;
    if (lines) {
        (*combo)++;
        int cb = 10 * lines + (lines >= 6 ? 300 : MULTI[lines]);
        g += (int)(cb * cmult(*combo) + 0.5) + 25 * bloom;
        if (board_empty_after) g += 300;
    } else *combo = 0;
    return g;
}

typedef struct { int slot, r, c; double val; } Choice;

// enumerate placements of piece pi
static int plist(const uint8_t *b, int pi, int *rs, int *cs) {
    int n = 0;
    for (int r = 0; r + PH[pi] <= 8; r++) for (int c = 0; c + PW[pi] <= 8; c++) if (fits(b, pi, r, c)) { rs[n] = r; cs[n] = c; n++; }
    return n;
}

// mode 0 = casual greedy (immediate gain, tie-break board eval)
// mode 1 = strong: search all orders of the remaining tray pieces (no knowledge of future trays)
static double best_seq; static int bs_slot, bs_r, bs_c;

static void dfs(const uint8_t *b, const uint8_t *dew, const int *tray, int nrem_mask, int combo, double acc, int depth,
                int first_slot, int first_r, int first_c, int refill_pending) {
    int moved = 0;
    for (int s = 0; s < 3; s++) {
        if (!(nrem_mask & (1 << s))) continue;
        int pi = tray[s];
        int rs[MAXPL], cs[MAXPL];
        int n = plist(b, pi, rs, cs);
        for (int k = 0; k < n; k++) {
            uint8_t nb[8], nd[8]; int bloom;
            int lines = apply(b, dew, pi, rs[k], cs[k], nb, nd, &bloom);
            int empty_after = 1; for (int i = 0; i < 8; i++) if (nb[i]) { empty_after = 0; break; }
            int c2 = combo;
            int g = gain_of(PS[pi], lines, bloom, lines ? empty_after : 0, &c2);
            int fs = depth == 0 ? s : first_slot, fr = depth == 0 ? rs[k] : first_r, fc = depth == 0 ? cs[k] : first_c;
            moved = 1;
            dfs(nb, nd, tray, nrem_mask & ~(1 << s), c2, acc + g, depth + 1, fs, fr, fc, 0);
        }
    }
    if (!moved || depth > 0) {
        // evaluate leaf: only consider sequences... evaluate every node that placed at least one? Use end of sequence only.
    }
    if (!moved && depth > 0) {
        int left = __builtin_popcount(nrem_mask);
        double v = W_SCORE * acc + eval_full(b) - W_STRAND * left;   // stranding a tray piece that cannot be placed = likely game over
        if (v > best_seq) { best_seq = v; bs_slot = first_slot; bs_r = first_r; bs_c = first_c; }
    }
}

// returns slot*100 + r*10 + c, or -1 if no move
int mf_choose(const uint8_t *b, const uint8_t *dew, const int *tray, int combo, int mode) {
    if (mode == 0) {
        double best = -1e18; int bslot = -1, br = 0, bc = 0;
        for (int s = 0; s < 3; s++) {
            int pi = tray[s]; if (pi < 0) continue;
            int rs[MAXPL], cs[MAXPL]; int n = plist(b, pi, rs, cs);
            for (int k = 0; k < n; k++) {
                uint8_t nb[8], nd[8]; int bloom;
                int lines = apply(b, dew, pi, rs[k], cs[k], nb, nd, &bloom);
                int empty_after = 1; for (int i = 0; i < 8; i++) if (nb[i]) { empty_after = 0; break; }
                int c2 = combo;
                int g = gain_of(PS[pi], lines, bloom, lines ? empty_after : 0, &c2);
                double v = 10.0 * g + eval_full(nb) * 0.3;
                if (v > best) { best = v; bslot = s; br = rs[k]; bc = cs[k]; }
            }
        }
        return bslot < 0 ? -1 : bslot * 100 + br * 10 + bc;
    }
    int mask = 0; for (int s = 0; s < 3; s++) if (tray[s] >= 0) mask |= 1 << s;
    best_seq = -1e18; bs_slot = -1;
    dfs(b, dew, tray, mask, combo, 0.0, 0, -1, 0, 0, 0);
    if (bs_slot < 0) return -1;
    return bs_slot * 100 + bs_r * 10 + bs_c;
}
