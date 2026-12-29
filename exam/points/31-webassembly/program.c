typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long long u64;
#define OUT(name) __attribute__((export_name(#name)))
#define IN(name) __attribute__((import_module("host"), import_name(#name)))
IN(add) int host_add(int, int);
IN(half) double host_half(double);
IN(big) long long host_big(long long);

OUT(fib) int fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
OUT(mix) long long mix(int a, long long b, float c, double d) { return a + b * 3 + (long long)(c * 2) - (long long)(d / 2); }
OUT(many) double many(int a, double b, int c, double d, int e, double f, int g, double h, int i, double j, int k, double l) { return a + b * 2 + c * 3 + d * 4 + e * 5 + f * 6 + g * 7 + h * 8 + i * 9 + j * 10 + k * 11 + l * 12; }
OUT(back) int back(int n) { int sum = 0; for (int i = 0; i < n; i++) sum = host_add(sum, i) ^ (int)host_half(i); return sum; }
OUT(bigger) long long bigger(int n) { long long v = 1; for (int i = 0; i < n; i++) v = host_big(v) + i; return v; }
OUT(pi) double pi(int n) { double s = 0; for (int i = 0; i < n; i++) s += (i & 1 ? -4.0 : 4.0) / (2 * i + 1); return s; }

static int one(int x) { return x + 1; }
static int two(int x) { return x * 2; }
static int three(int x) { return x - 3; }
static int (*const table[])(int) = { one, two, three };
OUT(turns) int turns(int n) { int v = 7; for (int i = 0; i < n; i++) v = table[i % 3](v) % 100003; return v; }

static u8 room[65536 * 2];
OUT(at) u8 *at(void) { return room; }
OUT(fnv) u32 fnv(int n) { u32 h = 2166136261u; for (int i = 0; i < n; i++) h = (h ^ room[i]) * 16777619u; return h; }
OUT(sort) void sort(int n) { u32 *a = (u32 *)room; for (int i = 1; i < n; i++) { u32 v = a[i]; int j = i - 1; for (; j >= 0 && a[j] > v; j--) a[j + 1] = a[j]; a[j + 1] = v; } }
OUT(random) u64 random_numbers(u64 seed, int n) { for (int i = 0; i < n; i++) { seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17; } return seed; }
OUT(peek) int peek(u32 where) { return *(volatile int *)where; }
OUT(divide) int divide(int a, int b) { return a / b; }
OUT(deep) int deep(int n) { volatile int here = n; return n ? deep(n - 1) + here : 0; }
OUT(grow) int grow(int pages) { return __builtin_wasm_memory_grow(0, pages); }
