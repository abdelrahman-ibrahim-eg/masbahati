# Sources and licenses

Shown in the app under the menu entry "عن التطبيق · المصادر".

- Quran text: Tanzil Quran Text (Uthmani, v1.1), https://tanzil.net, CC BY 3.0, used verbatim and unchanged. See TANZIL-LICENSE.txt.
- Quran font: Amiri Quran, SIL Open Font License. See OFL-AmiriQuran.txt.
- Recitation audio and ayah timings: https://www.mp3quran.net (public API and audio files, streamed by the reader, not stored in this repo apart from derived timing offsets in timings.json).
- Morning and evening adhkar text: Hisn al-Muslim by Sheikh Said bin Ali bin Wahf al-Qahtani, via OpenDua v0.0.4 (https://opendua.org), CC BY 4.0, prepared by Ihsan Labs, a Human Development Fund initiative. Data licence: https://opendua.org/licence/data
- Source (takhrij), virtue (fadl), hadith text and vocabulary notes for each dhikr: Morning-And-Evening-Adhkar-DB by Seen Arabic, https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB, MIT License (below). It is based on Hisn al-Muslim and its commentary by al-Qahtani and two books by Sheikh Walid al-Muqaddam. The hadith gradings are quoted as written in that source.

Human review: the texts need review by a qualified person. Check them against a trusted printed copy before relying on them.

## MIT License text for Morning-And-Evening-Adhkar-DB

MIT License

Copyright (c) 2024 Seen Arabic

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


- Mushaf page layout: line breaks of the 604-page, 15-line Madani Mushaf (KFGQPC 1405H print), taken from the Quran.com API v4 (verses/by_page, line_v1 field), https://api.quran.com. Only word-to-line assignment is used (mushaf.json); no fonts, glyphs or images. No explicit licence was stated for this dataset. Glyph shapes differ from the print because Amiri Quran is used. Short centered lines are inferred.

## UI font

IBM Plex Sans Arabic (SIL Open Font License 1.1), self-hosted in `fonts/` for offline use. License text: `fonts/OFL-IBMPlex.txt`.
