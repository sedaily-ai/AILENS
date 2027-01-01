"""원문 빈칸 3개와 독해 OX 한 문제. 외부 모델·음성·자료 다운로드 없음."""
from __future__ import annotations

import hashlib
import re
from pathlib import Path

from media_duration import measured_duration

# 수치와 단위를 함께 가린다. 선택지는 원문에서 얻은 서로 다른 표현만 쓴다.
_TERM = re.compile(
    r"(?<![\w.])(?:[0-9][0-9,.]*\s*(?:조|억|만|천)?\s*(?:원|달러|%p?|개|명|건|배|곳|조|억|만|대|주)"
    r"|[A-Za-z가-힣]{2,9}?(?=에서는|으로|에서|들이|에는|이나|부터|까지|은|는|이|가|을|를|의|와|과|에|로|도|·|[ ,.]|$))"
    r"(?=(?:에서는|으로|에서|들이|에는|이나|부터|까지|은|는|이|가|을|를|의|와|과|에|로|도)?(?:\W|$))"
)
_SKIP = {"이날", "이번", "올해", "지난해", "따라", "위해", "관련", "대해", "규모", "가운데", "이후",
         "최근", "현재", "통해", "다만", "대한", "경우", "모두", "지난", "것으로", "해당", "때문", "끝내", "향후", "제한", "등에", "모든", "이미", "따른", "가장", "까지"}


def _window(sentence, match, before_words=2):
    before = sentence[:match.start()].split()
    after = sentence[match.end():]
    # 빈칸 주변의 조사·어순을 보존하고 발췌한 경계에는 줄임표를 붙인다.
    if len(before) > before_words and before[-before_words] in {"원", "달러", "명", "개", "건"}:
        before_words += 1
    left = " ".join(before[-before_words:])
    left = ("…" if len(before) > before_words else "") + (left + " " if left else "")
    right = " ".join(after.split(" ")[:4])
    if len(right) < len(after):
        right += "…"
    return left, right


def _wrap(value):
    from quiz_renderer import font, SERIF
    face = font(SERIF, 57)
    lines = [""]
    for word in value.split():
        attempt = (lines[-1] + " " + word).strip()
        if face.getlength(attempt) > 750:
            lines.append(word)
        else:
            lines[-1] = attempt
    if len(lines) > 3 or any(face.getlength(line) > 750 for line in lines):
        return None
    return "\n".join(lines)


def _evidence_line(sentence, word):
    from quiz_renderer import font, BOLD
    # 단어를 자르거나 원문에 없는 주어·서술어를 보태지 않는다.
    tokens = sentence.split()
    i = next(i for i in range(len(tokens)) if word in " ".join(tokens[i:i + 1 + word.count(" ")]))
    j = i + 1 + word.count(" ")
    face = font(BOLD, 38)
    def quote(a, b):
        return ("…" if a else "") + " ".join(tokens[a:b]) + ("…" if b < len(tokens) else "")
    while i or j < len(tokens):
        if j < len(tokens) and face.getlength(quote(i, j+1)) < 848:
            j += 1
        elif i and face.getlength(quote(i-1, j)) < 848:
            i -= 1
        else:
            break
    return quote(i, j)


def build_exam(article):
    source = article["content"]
    candidates = []
    for sentence in re.split(r"(?<=[.!?。])\s+|[\r\n]+", source):
        sentence = sentence.strip()
        if not sentence:
            continue
        for m in _TERM.finditer(sentence):
            word = m[0]
            if (len(word) > 8 or word in _SKIP or word.endswith(("다", "며", "고", "한", "된", "할", "할지", "될", "았다", "라고", "보다", "했다", "있는"))
                    or sentence.count(word) > 1):
                continue
            left, right = _window(sentence, m)
            if len(left + right) < 9:
                continue
            prompt = _wrap(left + "____" + right)
            if not prompt:
                left, right = _window(sentence, m, 1)
                prompt = _wrap(left + "____" + right)
            if prompt:
                key = word.endswith(("시장", "결합", "소송", "은행", "산업", "금리", "수출", "주식", "거래", "투자"))
                rank = (word[0].isdigit(), key, word in article["title"], len(word) >= 4,
                        bool(left and right), source.count(word), len(word))
                candidates.append((rank, word, prompt, sentence))
    candidates.sort(key=lambda row: row[0], reverse=True)
    questions, used, answers = [], set(), set()
    seed = int(hashlib.sha256(source.encode()).hexdigest()[:8], 16)
    for _, word, prompt, sentence in candidates:
        if word in answers or sentence in used:
            continue
        options = list(dict.fromkeys(w for _, w, _, _ in candidates
                                     if w[0].isdigit() == word[0].isdigit() and w not in prompt
                                     and w not in word and word not in w))
        if word[0].isdigit():
            unit = re.sub(r"^[0-9,. ]+", "", word)
            options = [w for w in options if re.sub(r"^[0-9,. ]+", "", w) == unit]
        else:
            options.sort(key=lambda w: abs(len(w) - len(word)))
        if len(options) < 2:
            continue
        choices = options[:2]
        index = (seed + len(questions)) % 3
        choices.insert(index, word)
        questions.append(dict(prompt=prompt, choices=choices, answer=index + 1,
                              fact=word, detail=_evidence_line(sentence, word), evidence=sentence))
        answers.add(word)
        used.add(sentence)
        if len(questions) == 3:
            break
    if len(questions) < 3:
        raise ValueError("서로 다른 근거 문장 3개가 없어 퀴즈 보류")
    questions.sort(key=lambda q: source.index(q["evidence"]))
    if "검토할 수 있다" in source:
        ox = dict(prompt="‘검토할 수 있다’는\n검토를 시작했다는\n뜻이다. (O / X)", answer=2,
                  fact="가능성을 나타내요", detail="검토를 시작했는지는 알 수 없어요.", evidence="검토할 수 있다")
    else:
        # 원문/제목 대조 문제. X인 경우에도 가짜 수치나 문장을 만들지 않는다.
        terms = list(dict.fromkeys(w for _, w, _, _ in candidates if not w[0].isdigit()))
        if not terms:
            raise ValueError("제목 대조 문항 근거 없음")
        word = next((w for w in terms if (w in article["title"]) == bool(seed % 2)), terms[0])
        present = word in article["title"]
        ox = dict(prompt=f"‘{word}’ 표현이\n원래 기사 제목에도\n나온다. (O / X)", answer=1 if present else 2,
                  fact="제목에도 등장해요" if present else "제목에는 없어요",
                  detail=f"‘{word}’ 표현은 본문에 나옵니다.", evidence=word)
    questions.append(dict(ox, choices=["O", "X"]))
    category = article.get("top_category") or "경제"
    subject = category if len(category) <= 10 else "경제"
    headline = (article.get("card_copy") or {}).get("title", "")
    if headline and len(headline) <= 12:
        subject = headline
    return {"subject": subject + " 편", "questions": questions}


def transcript(exam):
    parts = ["오늘의 경제 뉴스 모의고사 · " + exam["subject"]]
    for i, q in enumerate(exam["questions"], 1):
        options = " / ".join(q["choices"])
        solution = q["choices"][q["answer"] - 1]
        parts.append(f"{i}. {q['prompt'].replace(chr(10), ' ')}\n{options}\n정답 {solution} · {q['detail']}")
    return "\n\n".join(parts)


def make_quiz(article, card: Path, directory: Path):
    from quiz_renderer import render, cover, load_exam
    article = dict(article, key=str(article["key"]), date=article.get("report_date") or article["date"])
    exam = build_exam(article)
    stamp = load_exam(article, exam)
    directory.mkdir(parents=True, exist_ok=True)
    video, thumb = directory / "quiz.mp4", directory / "quiz.jpg"
    render(article, exam, card, video, lounge=True)
    if abs((measured_duration(video) or 0) - 39) > 0.1:
        raise ValueError("퀴즈 파일 재생 시간 오류")
    cover(stamp, article["key"], exam["subject"], 3).save(thumb, quality=91)
    return {"mp4_path": video, "thumb_path": thumb, "transcript": transcript(exam)}
