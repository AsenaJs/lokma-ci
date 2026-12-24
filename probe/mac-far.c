/// Which far addresses does a Mac give, and where does memory without an address lie, seen from the program? With and without the address sanitizer.
#include <errno.h>
#include <mach/mach.h>
#include <mach/mach_vm.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/mman.h>

enum { SIZE = 32 << 20, STEP = 2 << 20 };

static void lies_in(uintptr_t address)
{
    mach_vm_address_t start = address;
    mach_vm_size_t size = 0;
    vm_region_basic_info_data_64_t info;
    mach_msg_type_number_t count = VM_REGION_BASIC_INFO_COUNT_64;
    mach_port_t object;
    if (mach_vm_region(mach_task_self(), &start, &size, VM_REGION_BASIC_INFO_64, (vm_region_info_t)&info, &count, &object) != KERN_SUCCESS)
        printf("nothing at or behind it");
    else
        printf("%s 0x%llx to 0x%llx", start <= address ? "inside of" : "next is", start, start + size);
}

int main(void)
{
    uintptr_t home = (uintptr_t)main;
    printf("the program: %p\n", (void *)home);
    for (int bits = 36; bits < 47; bits++) {
        uintptr_t want = ((uintptr_t)1 << bits) + STEP;
        printf("2^%d: ", bits);
        lies_in(want);
        void *at = mmap((void *)want, SIZE, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON | MAP_NORESERVE, -1, 0);
        printf(", asked %p, got %p%s\n", (void *)want, at, at == MAP_FAILED ? strerror(errno) : at == (void *)want ? " as asked" : " elsewhere");
        if (at != MAP_FAILED)
            munmap(at, SIZE);
    }
    for (int i = 0; i < 6; i++) {
        void *at = mmap(NULL, SIZE, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON | MAP_NORESERVE, -1, 0);
        printf("without an address, %d: %p, %+.1f MB from the program\n", i + 1, at, ((double)(uintptr_t)at - (double)home) / (1 << 20));
    }
    return 0;
}
