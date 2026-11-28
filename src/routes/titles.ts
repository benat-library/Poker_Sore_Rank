// 称号とネームプレートの API（/api/titles）。設定できるのは自分の分だけ
import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { errorJson, readJson } from '../lib/http'
import { loadPlayerTitles, loadTitleNews, saveTitleSeen } from '../lib/title-store'
import { NO_TITLE, PLATES, isPlate } from '../lib/titles'
import { todayJst } from '../lib/period'

const titles = new Hono<AppEnv>()

// 自分の称号の一覧と、選んでいる表示
titles.get('/me', async (c) => {
  const data = await loadPlayerTitles(c.env.DB, c.get('user').discord_id)
  return c.json({ ...data, plates: PLATES })
})

// 表示する称号とネームプレートを選ぶ
// shown_title：null（または 'none'）なら付けない、それ以外は持っていて今使える称号のキー。称号は選んだときだけ名前の上に出る
// plate：null ならなし、それ以外は PLATES のキー。送らなかった項目は変えない
titles.put('/me', async (c) => {
  const body = await readJson(c)
  if (!body) return errorJson(c, 400, 'リクエストの形式が正しくありません')
  const me = c.get('user').discord_id
  const sets: string[] = []
  const values: (string | null)[] = []

  if ('shown_title' in body) {
    const choice = body.shown_title
    if (choice !== null && typeof choice !== 'string') return errorJson(c, 400, '称号の選び方が正しくありません')
    if (choice !== null && choice !== NO_TITLE) {
      const mine = await loadPlayerTitles(c.env.DB, me)
      const title = mine.titles.find((t) => t.key === choice)
      if (!title) return errorJson(c, 400, 'その称号はまだ持っていません')
      if (!title.usable) return errorJson(c, 400, 'その称号は使える期間ではありません')
    }
    sets.push('shown_title = ?')
    values.push(choice)
  }
  if ('plate' in body) {
    if (body.plate !== null && !isPlate(body.plate)) return errorJson(c, 400, 'ネームプレートの色が正しくありません')
    sets.push('plate = ?')
    values.push(body.plate)
  }
  if (sets.length === 0) return errorJson(c, 400, '変える項目がありません')

  await c.env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE discord_id = ?`).bind(...values, me).run()
  const data = await loadPlayerTitles(c.env.DB, me, todayJst())
  return c.json({ ...data, plates: PLATES })
})

// まだ見せていない称号のお知らせ（手に入れた・外れた）
titles.get('/news', async (c) => c.json(await loadTitleNews(c.env.DB, c.get('user').discord_id)))

// お知らせを見た（keys：お知らせを出したときの snapshot）
titles.post('/news/seen', async (c) => {
  const body = await readJson(c)
  const keys = body?.keys
  if (!Array.isArray(keys) || keys.length > 500 || !keys.every((k) => typeof k === 'string')) {
    return errorJson(c, 400, 'リクエストの形式が正しくありません')
  }
  await saveTitleSeen(c.env.DB, c.get('user').discord_id, keys)
  return c.json({ ok: true })
})

export default titles
