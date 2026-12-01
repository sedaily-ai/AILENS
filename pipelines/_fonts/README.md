# 인스타 카드 대체 글꼴

- `NotoSansCJKkr-Black-hanja.otf` — Noto Sans CJK KR Black(notofonts/noto-cjk, Sans/OTF/Korean)에서 **KS X 1001 한자 4888자만** 남긴 서브셋(fontTools subset, 약 3MB).
  카드 제목 글꼴 Pretendard에 한자가 없어, 제목의 한자 글자만 이 글꼴로 그린다(2026-12-01, instagram_seoul_economic·instagram_single).
- 라이선스: SIL Open Font License 1.1 — `OFL-NotoSansCJK.txt`. 서브셋도 같은 라이선스로 재배포 가능(글꼴 이름은 원본 그대로).
- 다시 만들기: 원본 OTF를 받아 `fontTools.subset`으로 EUC-KR 한자(0xCAA1~0xFDFE) 유니코드만 남긴다.
