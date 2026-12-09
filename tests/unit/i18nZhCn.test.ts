import { describe, it, expect, afterEach } from 'vitest'
import { detectLocale, setLocale, t, translateCategory } from '../../src/i18n'

describe('zh-CN localization', () => {
  const win = window as unknown as { moment?: { locale?: () => string } }
  const origMoment = win.moment

  afterEach(() => {
    win.moment = origMoment
    setLocale('zh-TW')
  })

  it('detects zh-CN for simplified Chinese locales and zh-TW for traditional', () => {
    win.moment = { locale: () => 'zh-cn' }
    expect(detectLocale()).toBe('zh-CN')
    win.moment = { locale: () => 'zh-SG' }
    expect(detectLocale()).toBe('zh-CN')
    win.moment = { locale: () => 'zh-tw' }
    expect(detectLocale()).toBe('zh-TW')
    win.moment = { locale: () => 'zh-HK' }
    expect(detectLocale()).toBe('zh-TW')
    win.moment = { locale: () => 'en' }
    expect(detectLocale()).toBe('en')
  })

  it('translates UI strings and categories in zh-CN', () => {
    setLocale('zh-CN')
    expect(t('dashboard.title')).toBe('账本总览')
    expect(t('label.type.transfer')).toBe('转账')
    expect(translateCategory('food')).toBe('餐饮')
    expect(translateCategory('credit_card_payment')).toBe('信用卡还款')
  })
})
