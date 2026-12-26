import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  examples, baseEdit, start, directions, differences, picture, readFile, safeLink, problem, type RecordItem
} from '../../../../../admin/frontend/src/app/(authenticated)/timemachine-lab/model'

const entry=(index=0):RecordItem=>({
  id:'review-1', saved:'2026-12-26T00:00:00Z', format:'lens.tm/1',
  work:{...start(structuredClone(examples[index])),author:'테스트',pick:'B',reason:'화면 비교'}
})
describe("타임머신 실험실",()=>{
  it.each(examples.map((s,i)=>[s.label,i] as const))('%s 원화, 발췌, 시안, 검토 파일',(_,i)=>{
    const value=entry(i), {work}=value
    expect(readFile(JSON.stringify(value))).toEqual(value)
    expect(differences(work,work.story.focus)).toHaveLength(1)
    const prompts=directions(work)
    work.story.frames.forEach((frame,n)=>{
      expect(prompts[n]).toContain(JSON.stringify(frame.text))
      for(const alternative of [false,true]){
        if(alternative&&!frame.other)continue
        const asset=picture(frame,{...baseEdit,alternative})
        expect(existsSync(fileURLToPath(new URL('../../../../../admin/frontend/public'+asset,import.meta.url)))).toBe(true)
      }
    })
  })
  it('변경점, 작성자와 선택 이유가 없으면 저장 보류',()=>{
    const {work}=entry()
    work.reason="  "
    expect(problem(work)).not.toBe("")
    work.reason="테스트"
    work.edits[work.story.focus]={...baseEdit}
    expect(problem(work)).toMatch(/바꿔/)
  })
  it('출처를 변조한 기본 시안과 잘못된 말풍선을 거부',()=>{
    const v=entry(1)
    v.work.story.frames[0].caption="원문에 없는 발언"
    expect(()=>readFile(JSON.stringify(v))).toThrow()
    const another=entry(0)
    another.work.edits[1].lettering="bubble"
    expect(()=>readFile(JSON.stringify(another))).toThrow()
  })
  it('직접 입력된 기사에는 원문 발췌만을 허용',()=>{
    const v=entry()
    const s=v.work.story
    s.id='custom'
    s.article.page=0
    s.frames=s.frames.map(f=>({...f,line:0,caption:f.text,art:"",other:"",quote:null}))
    v.work.edits[1]={...baseEdit,space:65}
    expect(problem(v.work)).toBe("")
    s.frames[1].text=s.frames[1].caption="없는 내용"
    expect(()=>readFile(JSON.stringify(v))).toThrow()
  })
  it('외부 이미지 요청과 임의 링크 차단',()=>{
    const v=entry()
    v.work.edits[0].replacement='https://example.com/a.png'
    expect(()=>readFile(JSON.stringify(v))).toThrow()
    expect(safeLink("https://other-sedaily.com/test")).toBe('')
    expect(safeLink("javascript:alert(1)")).toBe('')
    expect(safeLink(v.work.story.article.url)).toBe(v.work.story.article.url)
  })
  it('검토자 이름, 검토 결과, 의견을 함께 전달',()=>{
    const v=entry()
    v.review={by:'검토',result:'return',message:'수정 의견'}
    expect(readFile(JSON.stringify(v)).review).toEqual(v.review)
    v.review.message=''
    expect(()=>readFile(JSON.stringify(v))).toThrow()
  })
})
