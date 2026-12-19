# GENESIS data sources

Manufacturer CPU identity, clock, cache, and power data are drawn from [ASRock AM4 processor support](https://www.asrock.com/support/cpu.asp?s=AM4) and ASUS board support lists. Per-pair source URLs are indexed in genesis_am4_v1.json. A firmware minimum is a vendor listing for that pair. An unlisted pair has unknown status. Confirm exact CPU revision, board markings and firmware notes before assembly.

Additional model identities, CPU characteristics and memory slot counts use [Doc Oliver's PC Part Dataset](https://github.com/docyx/pc-part-dataset). The original license follows.

MIT License

Copyright (c) 2021-2025 Doc Oliver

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


## Additional profiles

Memory part numbers, module size, rating, rank, timings and voltage are transcribed from the [Gigabyte B550 AORUS ELITE Cezanne QVL](https://download.gigabyte.com/FileList/Memory/mb_memory_b550-aorus-elite_cezanne.pdf?v=13ba53a7fb77b26e42c6454c6c344ffb). Check the individual kit before using it on a different motherboard. Case and GPU measurements are from the PC Part Dataset above. Distinct names include chip and VRAM where necessary. Rows with conflicting lengths were excluded.

AM4 mounting support comes from the [Cooler Master compatibility list](https://www.coolermaster.com/en-global/cpu-compatibility.html) and the individual Thermalright, ARCTIC and DeepCool URLs in genesis_parts_v1.json. Confirm included brackets on used units. These records supply identities and specifications only. They do not establish thermal capacity, benchmark scores or physical clearance.
