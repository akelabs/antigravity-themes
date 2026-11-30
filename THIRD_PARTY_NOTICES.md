# Third-Party Notices & Acknowledgements

`antigravity-themes` incorporates and adapts open-source work from the following third-party project. We are grateful to its author for publishing it under the MIT License.

---

## Mix4o445/antigravity-ascii-wallpapers

- **Upstream Repository**: https://github.com/Mix4o445/antigravity-ascii-wallpapers
- **Author / Copyright**: Copyright (c) 2026 Mix4o445
- **License**: MIT License
- **Usage in This Repository**:
  - Core Canvas 2D animated ASCII/Braille/Block/Katakana rendering primitives and math utilities adapted in `src/scene-core.js`.
  - Eight curated animated scenes (`lagoon`, `koi`, `jelly`, `fireflies`, `snow`, `starry`, `radar`, `saturn`) adapted into modular theme files under `themes/`.
  - Reference inspiration for Antigravity 2.0 full-window transparency / palette recoloring and Agent activity speed modulation in `src/theme-capsule-payload.js`.

### Original MIT License Text

```text
MIT License

Copyright (c) 2026 Mix4o445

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
```

---

## Sister Project Architecture Reference

- **Antigravity Pulse (`akelabs/antigravity-pulse`)**: https://github.com/akelabs/antigravity-pulse
  - Inspired the zero-dependency in-memory `app.asar` `dist/preload.js` patching architecture, `< 5ms` header-slice health check (`--check`), 1-second `Reload Window` hot-reload hook, cross-platform installer UX, and native `.agy-composer-footer` micro-capsule visual design.
