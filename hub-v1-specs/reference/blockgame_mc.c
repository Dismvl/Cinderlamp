// Monte-Carlo rollout bot for [Block game — name TBD]. Uses the same xoshiro128** + weighted pick as the engine, but its own
// RNG seeded from the position, so it never reads the game's real deal stream (no peeking at future trays).
#include <stdint.h>
#include <string.h>
#include <stdlib.h>


#define NP2 53
static int QW[NP2], QH[NP2], QS[NP2], QWT[NP2];
static uint8_t QRM[NP2][5];
static int TOTALW = 0;

void mc_init(const int *w, const int *h, const int *s, const int *wt, const uint8_t *rm) {
    TOTALW = 0;
    for (int i = 0; i < NP2; i++) { QW[i]=w[i]; QH[i]=h[i]; QS[i]=s[i]; QWT[i]=wt[i]; for (int k=0;k<5;k++) QRM[i][k]=rm[i*5+k]; TOTALW += wt[i]; }
}

typedef struct { uint32_t s[4]; } Rng;
static inline uint32_t rotl32(uint32_t x, int k) { return (x << k) | (x >> (32 - k)); }
static uint32_t nxt(Rng *g) {
    uint32_t s0=g->s[0], s1=g->s[1], s2=g->s[2], s3=g->s[3];
    uint32_t r = rotl32(s1 * 5, 7) * 9;
    uint32_t t = s1 << 9;
    s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3; s2 ^= t;
    s3 = rotl32(s3, 11);
    g->s[0]=s0; g->s[1]=s1; g->s[2]=s2; g->s[3]=s3;
    return r;
}
static uint32_t unif(Rng *g, uint32_t n) { uint32_t lim = (uint32_t)((0x100000000ULL / n) * n); for (;;) { uint32_t x = nxt(g); if (x < lim) return x % n; } }
static int wpick(Rng *g) { int x = unif(g, TOTALW); for (int i = 0; i < NP2; i++) { if (x < QWT[i]) return i; x -= QWT[i]; } return NP2-1; }

static inline int qfits(const uint8_t *b, int pi, int r, int c) {
    for (int k = 0; k < QH[pi]; k++) if (b[r+k] & (uint8_t)(QRM[pi][k] << c)) return 0;
    return 1;
}
static int qany(const uint8_t *b, int pi) {
    for (int r = 0; r + QH[pi] <= 8; r++) for (int c = 0; c + QW[pi] <= 8; c++) if (qfits(b, pi, r, c)) return 1;
    return 0;
}
static inline int pc(uint8_t x) { return __builtin_popcount(x); }

typedef struct { uint8_t b[8]; uint8_t dew[8]; int combo; long score; int over; } St;

static const int MULTIB[7] = {0, 0, 20, 60, 120, 200, 300};

static void respawn(St *st, Rng *g) {
    int empt[64], n = 0;
    for (int r = 0; r < 8; r++) for (int c = 0; c < 8; c++) if (!((st->b[r] >> c) & 1) && !((st->dew[r] >> c) & 1)) empt[n++] = r*8+c;
    if (n) { int k = empt[unif(g, n)]; st->dew[k/8] |= (uint8_t)(1 << (k%8)); }
}
static int dewcount(const St *st) { int n = 0; for (int i = 0; i < 8; i++) n += pc(st->dew[i]); return n; }

// apply placement of tray piece pi at r,c
static void qplace(St *st, int pi, int r, int c, Rng *dew) {
    for (int k = 0; k < QH[pi]; k++) st->b[r+k] |= (uint8_t)(QRM[pi][k] << c);
    long gained = QS[pi];
    uint8_t rowfull = 0, colmask = 0xFF;
    for (int i = 0; i < 8; i++) { if (st->b[i] == 0xFF) rowfull |= (uint8_t)(1 << i); colmask &= st->b[i]; }
    int lines = pc(rowfull) + pc(colmask);
    if (lines) {
        int bloom = 0;
        for (int i = 0; i < 8; i++) {
            uint8_t m = (uint8_t)(((rowfull >> i) & 1) ? 0xFF : colmask);
            bloom += pc(st->dew[i] & st->b[i] & m);
            st->dew[i] &= ~m;
            st->b[i] &= ~m;
        }
        st->combo++;
        double mult = 1.0 + 0.5 * (st->combo - 1); if (mult > 4.0) mult = 4.0;
        int cb = 10 * lines + (lines >= 6 ? 300 : MULTIB[lines]);
        gained += (int)(cb * mult + 0.5) + 25 * bloom;
        int empty = 1; for (int i = 0; i < 8; i++) if (st->b[i]) { empty = 0; break; }
        if (empty) gained += 300;
        for (int k = 0; k < bloom; k++) respawn(st, dew);
    } else st->combo = 0;
    st->score += gained;
}

static double beval(const uint8_t *b) {
    int empty = 0, holes = 0, trans = 0;
    for (int i = 0; i < 8; i++) empty += 8 - pc(b[i]);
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
    return 0.35 * empty - 1.1 * trans - 3.0 * holes;
}

// rollout policy: greedy immediate gain + board eval; returns 0 if placed, -1 if none fits
static int policy_step(St *st, int *tray, Rng *dew, int strong) {
    double best = -1e18; int bs = -1, br = 0, bc = 0;
    for (int s = 0; s < 3; s++) {
        int pi = tray[s]; if (pi < 0) continue;
        for (int r = 0; r + QH[pi] <= 8; r++) for (int c = 0; c + QW[pi] <= 8; c++) {
            if (!qfits(st->b, pi, r, c)) continue;
            St t = *st; Rng dd = *dew;
            qplace(&t, pi, r, c, &dd);
            double v = 10.0 * (t.score - st->score) + beval(t.b) * (strong ? 0.6 : 0.3);
            if (strong) { // avoid stranding other tray pieces
                for (int o = 0; o < 3; o++) if (o != s && tray[o] >= 0 && !qany(t.b, tray[o])) v -= 40.0;
            }
            if (v > best) { best = v; bs = s; br = r; bc = c; }
        }
    }
    if (bs < 0) return -1;
    qplace(st, tray[bs], br, bc, dew);
    tray[bs] = -1;
    if (tray[0] < 0 && tray[1] < 0 && tray[2] < 0) return 1; // tray emptied
    return 0;
}

// Evaluate root moves by Monte Carlo. mode: 0 casual (unused here), 1 strong.
// trays: current tray (-1 empty). Returns slot*100+r*10+c or -1.
int mc_choose(const uint8_t *b, const uint8_t *dew, const int *tray, int combo, int rollouts, int horizon, int strong_policy, uint32_t seed) {
    double bestv = -1e18; int bslot = -1, br = 0, bc = 0;
    for (int s = 0; s < 3; s++) {
        int pi = tray[s]; if (pi < 0) continue;
        for (int r = 0; r + QH[pi] <= 8; r++) for (int c = 0; c + QW[pi] <= 8; c++) {
            if (!qfits(b, pi, r, c)) continue;
            double tot = 0;
            for (int k = 0; k < rollouts; k++) {
                St st; memcpy(st.b, b, 8); memcpy(st.dew, dew, 8); st.combo = combo; st.score = 0;
                Rng deal, dw;
                uint32_t z = seed + 0x9E3779B9u * (k + 1);
                for (int j = 0; j < 4; j++) { z += 0x9E3779B9u; uint32_t x = z; x ^= x >> 16; x *= 0x21f0aaadu; x ^= x >> 15; x *= 0x735a2d97u; x ^= x >> 15; deal.s[j] = x; }
                z ^= 0xABCDEF01u;
                for (int j = 0; j < 4; j++) { z += 0x9E3779B9u; uint32_t x = z; x ^= x >> 16; x *= 0x21f0aaadu; x ^= x >> 15; x *= 0x735a2d97u; x ^= x >> 15; dw.s[j] = x; }
                int tr[3] = { tray[0], tray[1], tray[2] };
                qplace(&st, pi, r, c, &dw);
                tr[s] = -1;
                int steps = 0, dead = 0;
                if (tr[0] < 0 && tr[1] < 0 && tr[2] < 0) { for (int q = 0; q < 3; q++) tr[q] = wpick(&deal); }
                while (steps < horizon) {
                    int res = policy_step(&st, tr, &dw, strong_policy);
                    if (res < 0) { dead = 1; break; }
                    steps++;
                    if (res == 1) { for (int q = 0; q < 3; q++) tr[q] = wpick(&deal); }
                }
                double v = st.score + (dead ? -150.0 : beval(st.b) * 3.0);
                tot += v;
            }
            double avg = tot / rollouts;
            if (avg > bestv) { bestv = avg; bslot = s; br = r; bc = c; }
        }
    }
    return bslot < 0 ? -1 : bslot * 100 + br * 10 + bc;
}
