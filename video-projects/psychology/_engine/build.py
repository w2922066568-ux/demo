# -*- coding: utf-8 -*-
"""组装单文件 HTML：shell + gsap + (片头常量) + core_head + (片中主体) + core_tail"""
import os
import sys

ENGINE = os.path.dirname(os.path.abspath(__file__))
GSAP = os.path.join(ENGINE, "gsap.min.js")
HEAD = os.path.join(ENGINE, "core_head.js")
TAIL = os.path.join(ENGINE, "core_tail.js")

MARK_HEAD = "//@@CORE_HEAD@@"
MARK_TAIL = "//@@CORE_TAIL@@"


def build(video_dir, out_name):
    shell = open(os.path.join(video_dir, "_shell.html"), encoding="utf-8").read()
    main = open(os.path.join(video_dir, "_main.js"), encoding="utf-8").read()
    gsap = open(GSAP, encoding="utf-8").read()
    head = open(HEAD, encoding="utf-8").read()
    tail = open(TAIL, encoding="utf-8").read()

    assert MARK_HEAD in main, "缺少 %s 标记" % MARK_HEAD
    assert MARK_TAIL in main, "缺少 %s 标记" % MARK_TAIL
    assert "<!--__GSAP__-->" in shell and "<!--__MAIN__-->" in shell

    main = main.replace(MARK_HEAD, head).replace(MARK_TAIL, tail)
    out = shell.replace("<!--__GSAP__-->", "<script>\n" + gsap + "\n</script>")
    out = out.replace("<!--__MAIN__-->", "<script>\n" + main + "\n</script>")

    path = os.path.join(video_dir, out_name)
    open(path, "w", encoding="utf-8").write(out)
    print("BUILT %s  (%d bytes)" % (path, os.path.getsize(path)))
    return path


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
