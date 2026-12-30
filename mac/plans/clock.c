#include <stdint.h>
#include <stdio.h>
#include <time.h>

static uint64_t monotonic(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1000000000ull + t.tv_nsec;
}
#ifdef __APPLE__
static uint64_t uptime(void) { return clock_gettime_nsec_np(CLOCK_UPTIME_RAW); }
#endif
static void look(const char *name, uint64_t (*clock)(void))
{
    uint64_t first = clock(), before = first, least = UINT64_MAX;
    for (int i = 0; i < 1000000; i++) {
        uint64_t now = clock();
        if (now > before && now - before < least)
            least = now - before;
        before = now;
    }
    printf("%s: smallest step %llu ns, %.1f ns for a question\n", name, (unsigned long long)least, (before - first) / 1e6);
}
int main(void)
{
    look("CLOCK_MONOTONIC", monotonic);
#ifdef __APPLE__
    look("CLOCK_UPTIME_RAW", uptime);
#endif
    return 0;
}
