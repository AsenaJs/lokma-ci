#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <poll.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/uio.h>
#include <unistd.h>
#define LINES 64
#define BODY (4 << 20)
static char body[BODY], got[512 << 10], head[] = "HTTP/1.1 200 OK\r\nDate: Thu, 01 Jan 1970 00:00:00 GMT\r\nContent-Length: 4194304\r\n\r\n";
#define HEAD ((long)sizeof(head) - 1)
#define ALL (HEAD + BODY)
int main(int argc, char **argv)
{
    int rounds = atoi(argv[1]), wrong = 0, shown = 0;
    long more = 0, other = 0;
    for (long i = 0; i < BODY; i += 8) {
        char text[16];
        snprintf(text, sizeof text, "%07lx\n", i / 8);
        memcpy(body + i, text, 8);
    }
    struct sockaddr_in at = {.sin_family = AF_INET, .sin_addr.s_addr = htonl(INADDR_LOOPBACK)};
    socklen_t size = sizeof at;
    int listener = socket(AF_INET, SOCK_STREAM, 0);
    bind(listener, (struct sockaddr *)&at, size);
    listen(listener, 128);
    getsockname(listener, (struct sockaddr *)&at, &size);
    for (int round = 0; round < rounds; round++) {
        struct pollfd p[LINES * 2];
        long sent[LINES], seen[LINES], bad[LINES];
        int open = LINES;
        for (int i = 0; i < LINES; i++) {
            p[i].fd = socket(AF_INET, SOCK_STREAM, 0);
            if (connect(p[i].fd, (struct sockaddr *)&at, sizeof at))
                return perror("connect"), 2;
            p[LINES + i].fd = accept(listener, 0, 0);
            fcntl(p[i].fd, F_SETFL, O_NONBLOCK);
            fcntl(p[LINES + i].fd, F_SETFL, O_NONBLOCK);
            p[i].events = POLLIN;
            p[LINES + i].events = POLLOUT;
            sent[i] = seen[i] = 0;
            bad[i] = -1;
        }
        while (open) {
            poll(p, LINES * 2, 1000);
            for (int i = 0; i < LINES; i++) {
                struct pollfd *w = &p[LINES + i];
                if (w->fd < 0 || !w->revents)
                    continue;
                long left = ALL - sent[i], n;
                if (sent[i] < HEAD) {
                    struct iovec v[2] = {{head + sent[i], HEAD - sent[i]}, {body, BODY}};
                    n = writev(w->fd, v, 2);
                } else
                    n = send(w->fd, body + sent[i] - HEAD, left, 0);
                if (n > left) {
                    more++;
                    n = left;
                }
                if (n > 0)
                    sent[i] += n;
                else if (n < 0 && errno != EAGAIN)
                    other++;
                if (sent[i] >= ALL) {
                    shutdown(w->fd, SHUT_WR);
                    w->events = 0;
                    w->revents = 0;
                    close(w->fd);
                    w->fd = -1;
                }
            }
            for (int i = 0; i < LINES; i++) {
                if (p[i].fd < 0 || !p[i].revents)
                    continue;
                long n = read(p[i].fd, got, sizeof got);
                if (n > 0) {
                    for (long k = 0; k < n && bad[i] < 0; k++) {
                        long z = seen[i] + k;
                        if (z >= ALL || got[k] != (z < HEAD ? head[z] : body[z - HEAD])) {
                            bad[i] = z;
                            if (shown++ < 5)
                                printf("  round %d, wrong from %ld\n", round, z);
                        }
                    }
                    seen[i] += n;
                } else if (n == 0 || errno != EAGAIN) {
                    wrong += bad[i] >= 0 || seen[i] != ALL;
                    if (seen[i] != ALL && shown++ < 10)
                        printf("  %ld bytes came, %ld were given\n", seen[i], ALL);
                    close(p[i].fd);
                    p[i].fd = -1;
                    open--;
                }
            }
        }
    }
    if (more || other)
        printf("  the kernel said %ld times that it sent more than it was given, %ld times another error\n", more, other);
    printf("%d of %d bodies wrong\n", wrong, rounds * LINES);
    return 0;
}
