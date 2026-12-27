---
title: Python Tutor 示例
outline: 2
---

# Python Tutor 环境图示例

本页只用于验证移植过来的环境图组件（来自 composing-programs-zh，MIT）。

写法：在代码围栏的语言后加 `tutor`，后面可以跟 `step=N`（初始停在第 N 步）、
`cumulative=false`（只显示活跃帧）、`height=px`（组件高度）。

轨迹由 `docs/.vitepress/theme/components/pytutor/generate-pytutor-traces.py` 自动生成
（dev 启动、build、以及 dev 下改动含围栏的 .md 时各跑一次）；组件查不到轨迹时，会退回
官方 pythontutor.com 的 iframe。

## 1. 默认：可以逐步执行

```py tutor
from operator import mul
def square(x):
    return mul(x, x)
square(-2)
```

## 2. 停在指定步：step=3

```py tutor step=3
from operator import mul
def square(x):
    return mul(x, x)
square(-2)
```

## 3. 只显示活跃帧：cumulative=false

```py tutor cumulative=false
f = max
max = 3
result = f(2, 3, 4)
max(1, 2)  # 会引发错误
```

## 4. 堆对象与引用箭头

```py tutor height=520
pairs = [[1, 2], [3, 4]]
first = pairs[0]
first.append(5)
```

## 5. 异常

```py tutor
def divide(a, b):
    return a / b
divide(1, 0)
```
