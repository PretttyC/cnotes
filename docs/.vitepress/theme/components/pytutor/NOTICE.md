# Python Tutor 环境图组件 — 来源与许可

本目录下的 `pytutor-fence.ts`、`PythonTutorBlock.vue`、`TutorValueCell.vue`、
`utils.ts`、`arrows.ts`、`types.ts`、`pytutor.css`，以及仓库根目录的
`scripts/generate-pytutor-traces.py`，移植自
[csfive/composing-programs-zh](https://github.com/csfive/composing-programs-zh)
（站点 <https://composingprograms.csfive.org/>）。

移植时做的改动：

- 组件与工具模块合并到同一目录，import 路径改为相对当前目录；
- 轨迹文件路径改为 `docs/.vitepress/data/pytutor-traces.json`，扫描目录改为 `docs/src`；
- `pytutor.css` 末尾补了上游定义在 `theme/styles/tokens.css` 里的 `--cp-code-*` 与
  `--cp-focus-ring` 变量（浅色/深色），未改动其余样式。

上游站点代码以 MIT 许可发布，许可全文如下。

---

MIT License

Copyright (c) 2024 Mancuoj <https://github.com/mancuoj>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
