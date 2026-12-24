/// What macOS gives a program that wants memory for code, asked one by one as jit/t2_memory_macos.h asks it.
#include <errno.h>
#include <libkern/OSCacheControl.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/sysctl.h>
#include <unistd.h>

static void *ask(const char *what, uintptr_t address, size_t size, int rights, int flags)
{
    void *at = mmap((void *)address, size, rights, flags, -1, 0);
    printf("%-58s %s at %p, wished %p\n", what, at == MAP_FAILED ? strerror(errno) : "given", at == MAP_FAILED ? NULL : at, (void *)address);
    return at == MAP_FAILED ? NULL : at;
}

static void number(const char *name)
{
    int64_t value = 0;
    size_t size = sizeof(value);
    if (sysctlbyname(name, &value, &size, NULL, 0) == 0)
        printf("%s = %lld\n", name, (long long)value);
}

int main(void)
{
    enum { RWX = PROT_READ | PROT_WRITE | PROT_EXEC, RW = PROT_READ | PROT_WRITE };
    const size_t code_size = (size_t)24 << 20, data_size = (size_t)8 << 20;
    uintptr_t home = (uintptr_t)main, step = (uintptr_t)2 << 20;

    setvbuf(stdout, NULL, _IONBF, 0);
    number("kern.hv_vmm_present");
    printf("page %d, main at %p\n", getpagesize(), (void *)home);
    printf("pthread_jit_write_protect_supported_np() = %d\n", pthread_jit_write_protect_supported_np());
    void *plain = ask("MAP_JIT, anywhere", 0, code_size, RWX, MAP_PRIVATE | MAP_ANON | MAP_JIT);
    void *noreserve = ask("MAP_JIT | MAP_NORESERVE, anywhere", 0, code_size, RWX, MAP_PRIVATE | MAP_ANON | MAP_NORESERVE | MAP_JIT);
    ask("MAP_JIT without the right to run", 0, code_size, RW, MAP_PRIVATE | MAP_ANON | MAP_JIT);
    int close = 0, exact = 0;
    uintptr_t first = 0;
    for (uintptr_t away = step; away < ((uintptr_t)90 << 20); away += step) {
        uintptr_t wish = home - home % step + away;
        void *at = mmap((void *)wish, code_size, RWX, MAP_PRIVATE | MAP_ANON | MAP_NORESERVE | MAP_JIT, -1, 0);
        if (at == MAP_FAILED)
            continue;
        close++;
        if ((uintptr_t)at == wish) {
            exact++;
            first = first ? first : wish;
        }
        munmap(at, code_size);
    }
    printf("close to main: %d given, %d of them where they were wished, the first %p\n", close, exact, (void *)first);
    uint8_t *code = plain ? plain : noreserve;
    if (!code)
        return 0;
    ask("data right behind the code", (uintptr_t)code + code_size, data_size, RW, MAP_PRIVATE | MAP_ANON | MAP_NORESERVE);
    void *data = ask("data anywhere", 0, data_size, RW, MAP_PRIVATE | MAP_ANON | MAP_NORESERVE);
    printf("distance between code and data %lld MB\n", (long long)((intptr_t)data - (intptr_t)code) >> 20);
    static const uint32_t answer[] = { 0x52800540, 0xd65f03c0 };
    pthread_jit_write_protect_np(0);
    memcpy(code, answer, sizeof(answer));
    pthread_jit_write_protect_np(1);
    sys_icache_invalidate(code, sizeof(answer));
    printf("the code says %d\n", ((int (*)(void))code)());
    return 0;
}
