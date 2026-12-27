---
title: 函数定义
outline: 2
---

# 函数定义

函数定义（function definition），这是一种强大得多的抽象技术。通过它，我们可以将一个名称绑定到某个复合操作上，之后就能把这个操作当作一个整体来引用。

## def 语句

函数定义由一条 def 语句组成，它先给出函数名`<name>` 和用逗号分隔的 `<formal parameters>` 列表，接着是函数体（此处是一条 return 语句），用于指定函数的返回表达式 `<return expression>`，也就是每次应用该函数时要求值的表达式：
```python
def <name>(<formal parameters>):
    return <return expression>
```
第二行必须缩进——大多数程序员使用四个空格来缩进。

返回表达式不会立刻求值；它会作为新定义函数的一部分保存起来，直到函数真正被应用时才求值。

def 语句和赋值语句都会将名称绑定到值，而且会覆盖原有的任何绑定。  
例如，下面的 g 先是指向一个无参函数，接着指向一个数字，最后又指向另一个接受两个参数的函数：
```python
>>> def g():
        return 1
>>> g()
1
>>> g = 2
>>> g
2
>>> def g(h, i):
        return h + i
>>> g(1, 2)
3
```

## 环境

表达式求值所处的环境是一系列帧（frame），  
在图中画作方框。每个帧都包含若干绑定（binding），每条绑定把一个名称关联到对应的值。

在同一个帧内，一个名称只能出现一次。整个程序中只有一个全局（global）帧。

赋值语句和 import 语句会在当前环境的第一个帧中添加条目。到目前为止，我们的环境还只包含全局帧。

```py tutor cumulative=false
from math import pi
tau = 2 * pi
```
这张 **环境图（environment diagram）** 展示了当前环境中的绑定，以及各个名称所绑定的值。


函数也会出现在环境图中。  
import 语句会把名称绑定到内置函数上；def 语句会把名称绑定到该定义创建的用户定义函数上。

导入 mul 并定义 square 之后的最终环境如下所示：
```py tutor cumulative=false
from operator import mul
def square(x):
    return mul(x, x)
```