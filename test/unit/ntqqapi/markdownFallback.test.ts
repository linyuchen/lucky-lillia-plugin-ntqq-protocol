import { describe, expect, it } from 'vitest'
import { Msg } from '../../../src/ntqqapi/proto/index.js'
import { parseElements } from '../../../src/ntqqapi/helper/messageParsing.js'
import { ElementType } from '../../../src/ntqqapi/types/index.js'

describe('parseElements markdown fallback deduplication', () => {
  it('drops server legacy plain-text fallback when serviceType=45 markdownElement is present', () => {
    const mdBytes = Msg.MarkdownExtra.encode({ content: '满的？米饭锅满的还是血条满的' })
    const parsed = parseElements(
      [
        {
          text: {
            str: '满的？米饭锅满的还是血条满的',
          },
        } as any,
        {
          commonElem: {
            serviceType: 45,
            businessType: 1,
            pbElem: mdBytes,
          },
        } as any,
      ],
      true,
    )

    expect(parsed).toHaveLength(1)
    expect(parsed[0].elementType).toBe(ElementType.Markdown)
    expect(parsed[0].markdownElement?.content).toBe('满的？米饭锅满的还是血条满的')
  })

  it('keeps ordinary plain-text elements when no markdownElement is present', () => {
    const parsed = parseElements(
      [
        {
          text: {
            str: '普通文本消息',
          },
        } as any,
      ],
      true,
    )
    expect(parsed).toHaveLength(1)
    expect(parsed[0].elementType).toBe(ElementType.Text)
    expect(parsed[0].textElement?.content).toBe('普通文本消息')
  })
})
