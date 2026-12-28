"""Runs a program in a Windows pseudo-console and types Ctrl+C (byte 3) into it at a chosen moment, as a terminal does.

    ctrlc.py --after "ready" [--delay 0] [--presses 1] [--timeout 90] [--cwd <folder>] -- <program> [arguments...]

The first key goes --delay seconds after the words of --after stand in the output (--after "": after the start), and each
further one a second later. The answer is one JSON line: the seconds at which each key was sent, how the program ended,
how long it ran and what it printed. Ends with 0 only when every key asked for was sent while the program still ran, and
with 2 otherwise, whatever the program's own code was. After --timeout seconds the program is ended, and it ends with 2.
"""
import argparse
import ctypes as C
import ctypes.wintypes as W
import json
import re
import subprocess
import sys
import threading
import time

GAP = 1  # seconds between two presses
RUNNING = 0x102  # WaitForSingleObject: WAIT_TIMEOUT, the program still runs

k = C.WinDLL('kernel32', use_last_error=True)
class SI(C.Structure): _fields_ = [('cb', W.DWORD), ('a', W.LPWSTR), ('b', W.LPWSTR), ('c', W.LPWSTR), ('x', W.DWORD * 7), ('dwFlags', W.DWORD), ('show', W.WORD), ('cbr', W.WORD), ('r', C.c_void_p), ('i', W.HANDLE), ('o', W.HANDLE), ('e', W.HANDLE)]
class SIX(C.Structure): _fields_ = [('si', SI), ('attr', C.c_void_p)]
class PI(C.Structure): _fields_ = [('p', W.HANDLE), ('t', W.HANDLE), ('pid', W.DWORD), ('tid', W.DWORD)]
class XY(C.Structure): _fields_ = [('X', C.c_short), ('Y', C.c_short)]
k.CreatePseudoConsole.argtypes = [XY, W.HANDLE, W.HANDLE, W.DWORD, C.POINTER(C.c_void_p)]
k.UpdateProcThreadAttribute.argtypes = [C.c_void_p, W.DWORD, C.c_size_t, C.c_void_p, C.c_size_t, C.c_void_p, C.c_void_p]
k.InitializeProcThreadAttributeList.argtypes = [C.c_void_p, W.DWORD, W.DWORD, C.POINTER(C.c_size_t)]
k.CreateProcessW.argtypes = [W.LPCWSTR, W.LPWSTR, C.c_void_p, C.c_void_p, W.BOOL, W.DWORD, C.c_void_p, W.LPCWSTR, C.c_void_p, C.POINTER(PI)]
k.ClosePseudoConsole.argtypes = [C.c_void_p]
k.WaitForSingleObject.argtypes = [W.HANDLE, W.DWORD]
k.TerminateProcess.argtypes = [W.HANDLE, C.c_uint]


def pipe():
    r, w = W.HANDLE(), W.HANDLE()
    assert k.CreatePipe(C.byref(r), C.byref(w), None, 0)
    return r, w


def plain(text: str) -> str:
    """The console's output without its control sequences."""
    return re.sub(r'\x1b\][^\x07]*\x07|\x1b\[[0-9;?]*[ -/]*[@-~]', '', text)


def console(args, cwd, words, delay, presses, longest):
    """(exit code or None when the longest wait was over, seconds it ran, seconds at which a key was sent, what it printed)"""
    k.SetConsoleCtrlHandler(None, False)  # a child would inherit "ignore Ctrl+C"
    inr, inw = pipe()
    outr, outw = pipe()
    h = C.c_void_p()
    assert k.CreatePseudoConsole(XY(400, 3000), inr, outw, 0, C.byref(h)) == 0
    n = C.c_size_t()
    k.InitializeProcThreadAttributeList(None, 1, 0, C.byref(n))
    buf = C.create_string_buffer(n.value)
    assert k.InitializeProcThreadAttributeList(buf, 1, 0, C.byref(n)) and k.UpdateProcThreadAttribute(buf, 0, 0x20016, h, C.sizeof(h), None, None)
    s = SIX()
    s.si.cb = C.sizeof(s)
    s.si.dwFlags = 0x100
    s.attr = C.cast(buf, C.c_void_p)
    p = PI()
    if not k.CreateProcessW(None, subprocess.list2cmdline(args), None, None, False, 0x80000, None, cwd, C.byref(s), C.byref(p)):
        raise C.WinError(C.get_last_error())
    k.CloseHandle(inr)
    k.CloseHandle(outw)
    text, sent, t0 = [], [], time.time()

    def key():
        time.sleep(delay)
        for i in range(presses):
            if i:
                time.sleep(GAP)
            if k.WaitForSingleObject(p.p, 0) != RUNNING:  # ended already: a key now would stop nothing
                return
            d = W.DWORD()
            if k.WriteFile(inw, b'\x03', 1, C.byref(d), None):
                sent.append(round(time.time() - t0, 1))

    def read():
        b, d, started = C.create_string_buffer(65536), W.DWORD(), not words
        while k.ReadFile(outr, b, 65536, C.byref(d), None) and d.value:
            text.append(b.raw[:d.value].decode('utf8', 'replace'))
            if not started and words in plain(''.join(text)):
                started = True
                threading.Thread(target=key, daemon=True).start()

    reader = threading.Thread(target=read, daemon=True)
    reader.start()
    if not words:
        threading.Thread(target=key, daemon=True).start()
    ended = k.WaitForSingleObject(p.p, int(longest * 1000)) != RUNNING
    took, code = time.time() - t0, W.DWORD()
    if ended:
        k.GetExitCodeProcess(p.p, C.byref(code))
    else:
        k.TerminateProcess(p.p, 1)  # the program this run started, and no other
        k.WaitForSingleObject(p.p, 5000)
    time.sleep(.5)
    k.ClosePseudoConsole(h)
    reader.join(5)
    return code.value if ended else None, round(took, 1), list(sent), plain(''.join(text))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--after', required=True, help='words to wait for in the output ("" for none)')
    ap.add_argument('--delay', type=float, default=0, help='seconds after the words')
    ap.add_argument('--presses', type=int, default=1, help='how many times Ctrl+C is sent')
    ap.add_argument('--timeout', type=float, default=90, help='longest wait in seconds')
    ap.add_argument('--cwd', help='the folder the program starts in')
    ap.add_argument('program', nargs=argparse.REMAINDER, help='after --: the program and its arguments')
    a = ap.parse_args()
    program = a.program[1:] if a.program[:1] == ['--'] else a.program
    if not program or a.presses < 1:
        ap.error('which program, and how many presses? ctrlc.py --after "ready" -- node trial.mjs')
    try:
        code, took, sent, out = console(program, a.cwd, a.after, a.delay, a.presses, a.timeout)
    except (OSError, AssertionError) as e:
        print(json.dumps({'error': str(e) or 'the pseudo-console could not be set up'}))
        sys.exit(2)
    print(json.dumps({'sent': sent, 'asked': a.presses, 'ended': 'longest wait over' if code is None else code, 'seconds': took, 'output': out}))
    sys.exit(0 if code is not None and len(sent) == a.presses else 2)


if __name__ == '__main__':
    main()
