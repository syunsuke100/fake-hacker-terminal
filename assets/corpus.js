/*
 * corpus.js — 画面に流すテキスト素材
 *
 * ルール（PLAN.md 7 章）:
 * - すべて自作の、本物らしく見えるだけで何の役にも立たない架空のコード・ログ
 * - 本物の攻撃コードや、攻撃手順として読めるものは書かない
 * - 実在の IP は使わない（RFC 5737: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 のみ）
 * - 実在のドメインは使わない（example.com / *.test / *.invalid のみ）
 * - 実在の企業・組織・人物・CVE 番号・ソフトウェア製品名は使わない
 *   （ライブラリやサーバーの名前は fht / null / void などで始まる架空のもの）
 *
 * {TARGET} {HOST} {IP} {PORT} {MS} {TS} {N} {HEX8} {HASH} の大文字プレースホルダーは
 * main.js が表示する直前にランダムな値で置き換える。
 */
window.FHT_CORPUS = {
  /* 接続先のホスト（起動ごとにランダムで 1 つ選ばれる。ログの中にだけ出る） */
  targetHosts: [
    'mainframe.secret.test', 'core-7.vault.test', 'node-x.nowhere.invalid',
    'gateway.example.com', 'deep-core.test', 'sector-9.example.com'
  ],

  /* プロンプト（窓）のタイトル */
  windowTitles: [
    'Decrypting Mainframe', 'Packet Monitor', 'Quantum Cache', 'Firewall Bypass',
    'Kernel Debugger', 'Signal Analyzer', 'Uplink Relay', 'Memory Inspector',
    'Trace Route', 'Crypto Engine'
  ],

  /* {HOST} の候補 */
  hosts: [
    'relay-07.example.com', 'node3.vault.test', 'gw.nowhere.invalid',
    'ops-07.example.com', 'mainframe.secret.test', 'backup-02.vault.test',
    'proxy.somewhere.invalid', 'cdn-edge.vault.test', 'sandbox-9.example.com'
  ],

  /* プログレスバーの見出し */
  progressLabels: [
    'Bypassing firewall', 'Decrypting mainframe', 'Escalating privileges',
    'Compiling kernel module', 'Uploading payload', 'Brute-forcing auth token',
    'Rebuilding index', 'Syncing node mesh', 'Patching memory map',
    'Rerouting through 7 proxies', 'Establishing secure tunnel',
    'ファイアウォールを迂回中', '暗号鍵を解析中', 'ルート権限を取得中'
  ],

  /* ダウンロード演出のファイル名 */
  files: [
    'core_dump_0x7f.bin', 'node_manifest.json', 'access_logs_2026.tar',
    'firmware_v3.2.img', 'session_keys.enc', 'blueprints_v7.pdf.enc'
  ],

  /* パスワード解析で「確定」するパスワード（パスワード攻撃の窓でも使う。すべて架空） */
  passwords: [
    'Nebula#2026', 'k3rnel_P4nic!', 'Orbit-7734x', 'S1gnal$Path', 'v3ctor_Field9',
    'Cipher!Lake42', 'gr4nite_Moon7', 'Falcon*Delta5', 'Qu4ntum_Gate!', 'midnight_Relay88'
  ],

  /* ---- ポート総当たりの窓 ---- */

  /*
   * 「開いていた」ことにするポート。
   * サービス名は一般的な呼び名、バナーに出るソフト名とバージョンは架空のもの。
   */
  ports: [
    { port: 21,    svc: 'ftp',        note: '220 voidftpd 3.0.2 ready' },
    { port: 22,    svc: 'ssh',        note: 'SSH-2.0-nullsshd_9.1' },
    { port: 25,    svc: 'smtp',       note: '220 mx.vault.test ESMTP nullsmtp 4.1' },
    { port: 53,    svc: 'domain',     note: 'voidns 1.18 (recursion disabled)' },
    { port: 80,    svc: 'http',       note: 'voidhttpd/2.4.62  301 -> https' },
    { port: 110,   svc: 'pop3',       note: '+OK POP3 server ready' },
    { port: 143,   svc: 'imap',       note: '* OK IMAP4rev1 ready' },
    { port: 443,   svc: 'https',      note: 'TLSv1.3  cert CN=gateway.example.com' },
    { port: 1883,  svc: 'mqtt',       note: 'MQTT 5.0 broker (auth required)' },
    { port: 2222,  svc: 'ssh-alt',    note: 'SSH-2.0-nullsshd_8.4 (legacy)' },
    { port: 5900,  svc: 'vnc',        note: 'RFB 003.008' },
    { port: 6667,  svc: 'irc',        note: 'voidircd 2.11 :Welcome' },
    { port: 8080,  svc: 'http-proxy', note: 'voidhttpd/2.4.62  /admin (401)' },
    { port: 8443,  svc: 'https-alt',  note: 'TLSv1.2  self-signed certificate' },
    { port: 9100,  svc: 'printer',    note: 'raw print service' },
    { port: 31337, svc: 'unknown',    note: 'no banner (filtered response)' }
  ],
  /* 開いていたポートの下に出す補足 */
  portDetails: [
    '|_ banner grabbed in {MS} ms',
    '|_ auth methods: publickey, password',
    '|_ tls: x25519 / chacha20-poly1305',
    '|_ rate limited after 20 requests',
    '|_ service fingerprint matched (confidence 92%)',
    '|_ host key fingerprint {HEX8}:{HEX8}'
  ],
  /* ときどき挟む状態表示 */
  portNotes: [
    { text: '[~] adaptive timing: rtt {MS} ms, window 1024', cls: 'dim' },
    { text: '[!] icmp rate limit detected, backing off 250 ms', cls: 'warn' },
    { text: '[~] retransmitting {N} probes (no response)', cls: 'dim' },
    { text: '[~] host is up ({MS} ms latency), ttl 64', cls: 'dim' }
  ],

  /* ---- パスワード攻撃の窓 ---- */

  /* 攻撃しているふりをするアカウント（すべて予約済み・架空のドメインの役割アカウント） */
  accounts: [
    'admin@vault.test', 'ops-deploy@core-7.vault.test', 'svc-backup@deep-core.test',
    'sysop@sector-9.example.com', 'monitor@gateway.example.com', 'root@mainframe.secret.test',
    'db-admin@node-x.nowhere.invalid'
  ],
  /* 試しているふりをするパスワード候補（一般的な英単語 + 語尾を組み合わせる。漏えいリストは使わない） */
  dictionary: [
    'welcome', 'summer', 'winter', 'spring', 'autumn', 'falcon', 'orbit', 'nebula',
    'cipher', 'vector', 'kernel', 'signal', 'gateway', 'server', 'backup', 'deploy',
    'access', 'secure', 'matrix', 'harbor', 'granite', 'quantum', 'relay', 'midnight', 'admin'
  ],
  suffixes: ['', '', '1', '123', '2025', '2026', '!', '#1', '0000', '!!', '@01', '99', '_admin'],
  passNotes: [
    { text: '[!] server returned 429, backing off 500 ms', cls: 'warn' },
    { text: '[~] wordlist chunk loaded (8,192 entries)', cls: 'dim' },
    { text: '[~] mutation rules applied: leet, case, suffix', cls: 'dim' },
    { text: '[!] response jitter {MS} ms, re-syncing timer', cls: 'warn' }
  ],
  passFound: [
    'hash verified against stored digest', 'session token issued, ttl 3600 s',
    'login confirmed: uid 1001, groups: wheel, ops', 'credentials cached to session store'
  ],

  /* Enter でアクセスを試みたときのメッセージ */
  authSuccess: [
    'session established (uid=1001)', 'token accepted, privilege level 3',
    'handshake verified', 'shell spawned on tty1', 'credentials accepted', 'mfa challenge passed'
  ],
  authDenied: [
    'invalid credentials', 'token expired', 'insufficient privilege',
    'connection reset by peer', 'signature mismatch', 'account locked, retry in 30 s'
  ],

  /* ログ行の部品 */
  verbs: [
    'Handshaking with', 'Rerouting through', 'Decompiling', 'Negotiating with',
    'Fingerprinting', 'Enumerating', 'Calibrating', 'Encrypting', 'Hashing',
    'Pinging', 'Synchronizing', 'Compressing', 'Indexing', 'Deobfuscating', 'Mapping'
  ],
  objects: [
    'the mainframe', 'quantum cache', 'firewall layer {N}', 'routing table', 'kernel module {N}',
    'session cache', 'proxy #{N}', '{HOST}', '{IP}:{PORT}', 'auth daemon',
    'cipher suite', 'sector {N}', 'node mesh', 'backup tapes', 'tls session {HEX8}'
  ],
  statuses: [
    { text: 'OK', cls: 'ok', w: 6 },
    { text: 'DONE', cls: 'ok', w: 3 },
    { text: 'SKIPPED', cls: 'dim', w: 1 },
    { text: 'RETRY... OK', cls: 'warn', w: 1 },
    { text: 'TIMEOUT (retry 1/3)', cls: 'warn', w: 1 }
  ],
  hops: [
    'gw.home.test', 'relay.nowhere.invalid', 'ix-07.example.com',
    'edge-3.example.com', 'tunnel.secret.test', 'transit.invalid', 'core-rtr.vault.test'
  ],

  /* キーを押すたびに少しずつ流れる、架空のコード（どれも動かない。API はすべて架空） */
  snippets: [
`/*
 * tunnel.c - encrypted session tunnel (fht transport layer)
 *
 * Maintains a per-session key schedule and rotates it every
 * REKEY_INTERVAL packets. All buffers are zeroed on teardown.
 */
#include <stdint.h>
#include <fht/net.h>
#include <fht/crypto.h>

#define REKEY_INTERVAL   4096u
#define POOL_WORDS       64

static uint32_t entropy_pool[POOL_WORDS];
static uint64_t session_epoch = 0x1F4A2BULL;

/* mix the peer nonce into the local pool before deriving a new key */
int tunnel_rekey(struct fht_session *s, uint32_t flags)
{
    for (int i = 0; i < POOL_WORDS; i++) {
        entropy_pool[i] ^= (s->peer_nonce >> (i & 7)) | flags;
        if (entropy_pool[i] == 0)
            return -FHT_EWEAKKEY;   /* never accept an all-zero word */
    }
    session_epoch = rotl64(session_epoch, 13) ^ s->nonce;
    return fht_kdf_derive(s, session_epoch, sizeof entropy_pool);
}`,

`# fw_audit.py - walk the gateway rule table and record accepting chains
from fht.netio import Session, Packet
from fht.log import trace

class RuleAuditor:
    """Send one marked probe per chain and keep the chains that answer."""

    def __init__(self, target="{TARGET}", timeout=2.5):
        self.target = target
        self.timeout = timeout
        self.accepted = []

    def probe(self, chain):
        # the mark lets us match the echo back to the chain that passed it
        pkt = Packet(dst=self.target, mark=chain.id, ttl=64)
        reply = Session.current().exchange(pkt, timeout=self.timeout)
        if reply and reply.flags.ack:
            self.accepted.append(chain.name)
            trace("[+] chain %s accepts marked traffic" % chain.name)
        return reply`,

`; mix.asm - inner loop of the block mixer (x86-64, System V ABI)
; in:  rdi = state table (64 qwords), [rbp-0x18] = seed
; out: state committed through fht_commit_state
section .text
global fht_mix_block

fht_mix_block:
    push  rbp
    mov   rbp, rsp
    mov   rax, [rbp-0x18]        ; load seed from caller frame
    xor   rcx, rcx               ; i = 0
    lea   rdi, [rel state_table]
.round:
    rol   rax, 0x0d              ; diffuse
    xor   rax, [rdi+rcx*8]
    inc   rcx
    cmp   rcx, 0x40              ; 64 rounds
    jne   .round
    call  fht_commit_state
    pop   rbp
    ret`,

`$ fhtctl connect --target {TARGET} --cipher chacha20-poly1305
[*] resolving {TARGET} ... {IP}
[*] opening socket on port {PORT}
[*] negotiating cipher suite: chacha20-poly1305 / x25519
[+] handshake complete in {MS} ms
$ fhtctl upload --file agent.bin --verify
[*] uploading agent.bin ............ 100%
[+] sha256 verified
$ fhtctl status
    uplink      : STABLE
    latency     : {MS} ms
    encryption  : ENABLED
    session     : {HEX8}`,

`// layer_decrypt.js - peel the encrypted layers of the remote store
const store = await fht.connect("{TARGET}", { timeout: 30000, retries: 3 });

async function decryptLayer(n) {
  // each layer key is derived from the session secret and the layer index
  const key = await fht.kdf(store.secret, { info: "layer-" + n, length: 32 });
  for (const block of store.blocks(n)) {
    block.xor(key).rotate(7);
    if (!block.verifyMac()) throw new IntegrityError("MAC mismatch at block " + block.index);
  }
  return store.layer(n).commit();
}

for (let layer = 1; layer <= 7; layer++) {
  await decryptLayer(layer);
  console.log("layer " + layer + ": unlocked");
}`,

`-- audit: most frequent failed logins in the last 24 hours
SELECT user_name, src_ip, COUNT(*) AS failures
  FROM auth_log
 WHERE result = 'FAIL'
   AND ts > NOW() - INTERVAL '24 hours'
 GROUP BY user_name, src_ip
 ORDER BY failures DESC
 LIMIT 10;

-- lock every account flagged by the anomaly job
UPDATE accounts
   SET locked = TRUE, locked_at = NOW()
 WHERE user_name IN (SELECT user_name FROM flagged_users);
-- 3 rows affected`,

`// src/scheduler.rs - worker pool for the node mesh
use fht::{Node, Result, Telemetry};

#[derive(Debug, Clone)]
struct Job {
    priority: u8,
    targets: Vec<&'static str>,
}

/// Add workers in steps of level until the core reaches its thermal limit.
fn overclock(core: &mut Node, level: u32) -> Result<()> {
    let mut heat = core.temperature();
    while heat < 85 {
        core.spawn_workers(level)?;
        heat = core.temperature() + level as i32;
    }
    core.throttle(Telemetry::Thermal)?;
    Ok(())
}`,

`# operation.yml - relay chain and retry policy
operation:
  codename: "nightfall"
  target: {TARGET}
  relay:            # traffic leaves through these hops in order
    - {IP}
    - {IP}
    - {IP}
  transport: tls1.3
  stealth: high
  retries: 3
  backoff_ms: 250
  on_failure: rollback`,

`package uplink

import "fht/net"

// Dial opens a TLS session to host and waits for the version handshake.
func Dial(host string) error {
    conn, err := net.DialTLS(host, ":{PORT}")
    if err != nil {
        return net.Errorf("dial %s: %v", host, err)
    }
    defer conn.Close()

    // send hello frames until the peer acknowledges our protocol version
    for i := 0; i < 0x10; i++ {
        conn.Send(net.Frame{Seq: i, Body: []byte("HELLO v2")})
    }
    return conn.WaitAck()
}`,

`;; relays.lisp - rank relays by measured latency and load
(defun relay-score (relay)
  (let ((rtt (relay-rtt relay)))
    (if (> rtt 900)
        (error "relay ~a timed out" (relay-name relay))
        (/ 1000.0 (+ rtt (relay-load relay))))))

;; highest score first
(defun rank-relays (relays)
  (sort (copy-list relays) #'> :key #'relay-score))`,

`#!/bin/sh
# rotate.sh - rotate session keys on every node in the mesh
set -eu
TARGET="{TARGET}"
for node in node-01 node-02 node-03 node-04; do
    echo "[*] rotating keys on $node"
    fhtctl keys rotate --node "$node" --target "$TARGET"
done
echo "[+] all nodes rotated"`,

`$ make -j16 all
  CC      kernel/sched.o
  CC      kernel/crypto/kdf.o
  CC      drivers/net/fht0.o
  GEN     include/generated/autoconf.h
  LD      vmfht
warning: unused variable 'retry_count' [-Wunused-variable]
  OBJCOPY fht.bin
  SIGN    fht.bin (key: build-2026)
Build complete: 0 errors, 1 warning`,

`/* hash.h - lightweight non-cryptographic hashes for cache keys */
static inline uint32_t fnv_step(uint32_t h, uint8_t c)
{
    /* FNV-1a style step: xor first, then multiply by the prime */
    return (h ^ c) * 0x01000193u;
}

/* shift-xor mix; fast, but never use it for anything secret */
static inline unsigned long mix_hash(const char *s)
{
    unsigned long h = 0xC0FFEEUL;
    while (*s)
        h = (h << 5) ^ (h >> 3) ^ (unsigned char)*s++;
    return h ^ 0x5EC2E7;
}`,

`{TS} fht0: link up, 10 Gbps, full duplex
{TS} fht0: assigned {IP}
{TS} crypto: registered 42 cipher modules
{TS} ntp: clock skew {MS} ms, adjusting
{TS} scheduler: 128 workers online
{TS} session: handshake with {HOST} OK
{TS} audit: 0 policy violations`,

`// RouteOptimizer.hpp - choose the lowest-latency healthy path through the mesh
class RouteOptimizer final : public Node {
public:
    explicit RouteOptimizer(Target t) : Node(std::move(t)) {}

    Route best(const Mesh& m) const override {
        auto path = m.routes()
                  | filter([](auto& r) { return r.healthy(); })
                  | min_by(&Route::latency);
        return path ? *path : Route::direct();   // fall back to the direct link
    }
};`,

`// SessionMonitor.java - drop sessions that have been idle for too long
public final class SessionMonitor implements Runnable {
    private static final long STALE_MS = 30_000L;
    private final SessionTable table;

    public SessionMonitor(SessionTable table) { this.table = table; }

    @Override
    public void run() {
        long now = System.currentTimeMillis();
        for (Session s : table.active()) {
            if (now - s.lastSeen() > STALE_MS) {
                table.drop(s.id(), "stale");
                Log.info("dropped stale session " + s.id());
            }
        }
    }
}`,

`<?php // auth_gate.php - validate the session token before serving the portal
function validate_token(string $token): bool {
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        return false;                       // malformed token
    }
    [$header, $payload, $sig] = $parts;
    $expected = hash_hmac('sha256', $header . '.' . $payload, SECRET_KEY);
    return hash_equals($expected, $sig);    // constant-time compare
}
echo validate_token($_COOKIE['session'] ?? '') ? 'OK' : 'DENIED';`
  ]
};
