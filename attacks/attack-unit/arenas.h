/// Holds the arenas of the engine against each other. The sanitizer builds have none for small blocks, so only a build without sanitizers says anything
/// about them (`PLAIN=1 build.sh`).
#if JS_ARENA_LARGE_BLOCKS_ONLY
static void look_at_arenas(void) {}
static void say_arenas(void) {}
#else
static int64_t arenas_checked;
/// Holds the bitmaps, the counts and both lists of all arenas against each other.
static const char *arenas_are_wrong(void)
{
    static uint8_t listed[256];
    JSArenaState *state = &rt->arena_state;
    arenas_checked++;
    for (int i = 0; i < JS_ARENA_BLOCK_SIZE_COUNT; i++) {
        struct list_head *el;
        int in_lists = 0, seen = 0, with_room = 0, in_free = 0;
        for (void *ptr = state->cache[i].head; ptr; ptr = *(void **)ptr) {
            JSMallocBlockHeader *b = container_of(ptr, JSMallocBlockHeader, user_data);
            if (++in_lists > 5000) return "the list of a size has no end";
            if (b->block_size_idx != i) return "a block of another size in a list";
            JSArena *ar = (JSArena *)((uint8_t *)b - (size_t)arena_block_sizes[i] * b->u.block_idx - arena_blocks_at[i]);
            if (ar->block_size_idx != i || b->u.block_idx >= ar->n_blocks) return "a block that is in no arena";
            if (ar->free_bits[b->u.block_idx / 64] >> b->u.block_idx % 64 & 1) return "a block in a list whose bit is set";
        }
        if (in_lists != state->cache[i].count) return "the count of a list";
        list_for_each(el, &state->arena_list[i]) {
            JSArena *ar = list_entry(el, JSArena, link);
            int bits = 0;
            if (ar->n_blocks != arena_block_counts[i]) return "the number of blocks";
            for (int w = 0; w <= (ar->n_blocks - 1) / 64; w++) bits += __builtin_popcountll(ar->free_bits[w]);
            if (ar->n_blocks % 64 && ar->free_bits[ar->n_blocks / 64] >> ar->n_blocks % 64) return "a bit behind the last block";
            if (bits != ar->n_blocks - ar->n_used_blocks) return "bits and n_used_blocks";
            if (ar->n_used_blocks == 0) return "an arena that is empty";
            with_room += bits > 0;
            memset(listed, 0, sizeof(listed));
            for (void *ptr = state->cache[i].head; ptr; ptr = *(void **)ptr) {
                JSMallocBlockHeader *b = container_of(ptr, JSMallocBlockHeader, user_data);
                if ((uint8_t *)b > (uint8_t *)ar && (uint8_t *)b < (uint8_t *)ar + arena_blocks_at[i] + ar->n_blocks * arena_block_sizes[i]) {
                    if (listed[b->u.block_idx]++) return "a block twice in a list";
                    seen++;
                }
            }
            for (int k = 0; k < ar->n_blocks; k++)
                if (arena_get_block(ar, k)->u.block_idx != k || arena_get_block(ar, k)->block_size_idx != i) return "the head of a block";
        }
        if (seen != in_lists) return "a block in a list of an arena that is gone";
        list_for_each(el, &state->free_arena_list[i]) {
            JSArena *ar = list_entry(el, JSArena, free_link);
            in_free++;
            if (ar->n_used_blocks == ar->n_blocks) return "a full arena among those with room";
        }
        if (in_free != with_room) return "arenas with room that are not listed";
    }
    return NULL;
}

static long arenas_most_used;

static void look_at_arenas(void)
{
    const char *why = arenas_are_wrong();
    if (why) {
        printf("FAIL the arenas: %s\n", why);
        fflush(stdout);
        abort();
    }
    for (int i = 0; i < JS_ARENA_BLOCK_SIZE_COUNT; i++) {
        struct list_head *el;
        long used = 0;
        list_for_each(el, &rt->arena_state.arena_list[i])
            used += list_entry(el, JSArena, link)->n_used_blocks;
        arenas_most_used = max_int64(arenas_most_used, used);
    }
}

static void say_arenas(void)
{
    printf("arenas looked at %lld times, %ld blocks of one size at most\n", (long long)arenas_checked, arenas_most_used);
    CHECK(arenas_checked > 0 && arenas_most_used > 0);
#ifdef ARENA_BATCHES
    printf("batches made: %ld\n", batches_made);
    CHECK(batches_made > 0);
#endif
}
#endif
