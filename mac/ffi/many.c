#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#define TEN(type, name, format) \
    const char *name(type a, type b, type c, type d, type e, type f, type g, type h, type i, type j, type k, type l) \
    { static char text[300]; snprintf(text, sizeof(text), format " " format " " format " " format " " format " " format " " format " " format " | " format " " format " " format " " format, a, b, c, d, e, f, g, h, i, j, k, l); return text; }
TEN(int8_t, i8_12, "%d")
TEN(uint8_t, u8_12, "%u")
TEN(int16_t, i16_12, "%d")
TEN(int32_t, i32_12, "%d")
TEN(int64_t, i64_12, "%lld")
TEN(float, f32_12, "%g")
TEN(double, f64_12, "%g")
TEN(bool, bool_12, "%d")
const char *mixed(int32_t a, double x, int32_t b, int32_t c, int32_t d, int32_t e, int32_t f, int32_t g, int32_t h, int32_t i, int64_t j, int8_t k, void *p, int16_t l)
{ static char text[300]; snprintf(text, sizeof(text), "%d %g %d %d %d %d %d %d %d | %d %lld %d %p %d", a, x, b, c, d, e, f, g, h, i, (long long)j, k, p, l); return text; }
typedef int64_t (*Back)(int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t);
int64_t calls_back(Back f) { return f(1, 2, 3, 4, 5, 6, 7, 8, 9, 10); }
