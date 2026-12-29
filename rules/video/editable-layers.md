---
title: Every animated element is an editable layer
checked: true
---

In HyperFrames projects, every animated element sits inside a plain .layer wrapper with a data-name. The wrapper holds position, size and rotation and is never animated; animation runs on the inner element.
