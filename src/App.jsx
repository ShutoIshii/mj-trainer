import { useCallback, useEffect, useMemo, useState } from 'react'

const TILE_SIZE = 64
const PINZU = [1,2,3,4,5,6,7,8,9]
const tileCode = (n) => `${n}p`

function Tile({ n, dim = false, highlight = false, onClick, className = '', size = TILE_SIZE }) {
  const src = `${import.meta.env.BASE_URL}tiles/${tileCode(n)}.png`

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'tileBtn',
        dim ? 'dim' : '',
        highlight ? 'highlight' : '',
        className,
      ].join(' ')}
      aria-label={`${n}p`}
    >
      <img
        className="tileImg"
        src={src}
        alt={`${n}p`}
        width={size}
        height={size}
        draggable={false}
      />
    </button>
  )
}

/**
 * --- Agari check (pinzu only) ---
 */
function countsFromHand(hand13) {
  const c = Array(9).fill(0)
  for (const n of hand13) c[n - 1]++
  return c
}

function isChiitoitsu(counts) {
  let pairs = 0
  let tiles = 0
  for (let i = 0; i < 9; i++) {
    tiles += counts[i]
    if (counts[i] === 2) pairs++
    else if (counts[i] === 4) pairs += 2
    else if (counts[i] === 0) {}
    else return false
  }
  return tiles === 14 && pairs === 7
}

function canFormMelds(counts) {
  let i = 0
  while (i < 9 && counts[i] === 0) i++
  if (i === 9) return true

  if (counts[i] >= 3) {
    counts[i] -= 3
    if (canFormMelds(counts)) return true
    counts[i] += 3
  }

  if (i <= 6 && counts[i] >= 1 && counts[i + 1] >= 1 && counts[i + 2] >= 1) {
    counts[i]--; counts[i + 1]--; counts[i + 2]--
    if (canFormMelds(counts)) return true
    counts[i]++; counts[i + 1]++; counts[i + 2]++
  }

  return false
}

function isStandardAgari(counts) {
  let total = 0
  for (let i = 0; i < 9; i++) total += counts[i]
  if (total !== 14) return false

  for (let head = 0; head < 9; head++) {
    if (counts[head] >= 2) {
      const work = counts.slice()
      work[head] -= 2
      if (canFormMelds(work)) return true
    }
  }
  return false
}

function isAgari(counts, chiitoiEnabled) {
  return isStandardAgari(counts) || (chiitoiEnabled && isChiitoitsu(counts))
}

function waitsForHand13(hand13, chiitoiEnabled) {
  const base = countsFromHand(hand13)
  const waits = []
  for (const n of PINZU) {
    const idx = n - 1
    if (base[idx] >= 4) continue
    const c = base.slice()
    c[idx]++
    if (isAgari(c, chiitoiEnabled)) waits.push(n)
  }
  return waits.sort((a,b)=>a-b)
}

/**
 * --- Spawn ---
 * spawnMode:
 *  - 'consecutiveKinds' : 連続n種類から13枚生成
 *  - 'randomTiles'      : 1〜9から13枚をランダムに生成（種類数の制約なし）
 */
function pickAllowedKindsConsecutive(k) {
  const maxStart = 10 - k
  const start = 1 + Math.floor(Math.random() * maxStart)
  const arr = []
  for (let i = 0; i < k; i++) arr.push(start + i)
  return arr
}

function generateHand13FromKinds(allowedArr) {
  const counts = Array(9).fill(0)
  const hand = []
  while (hand.length < 13) {
    const n = allowedArr[Math.floor(Math.random() * allowedArr.length)]
    const idx = n - 1
    if (counts[idx] >= 4) continue
    counts[idx]++
    hand.push(n)
  }
  hand.sort((a,b)=>a-b)
  return hand
}

function generateHand13RandomTiles() {
  const counts = Array(9).fill(0)
  const hand = []
  while (hand.length < 13) {
    const n = 1 + Math.floor(Math.random() * 9)
    const idx = n - 1
    if (counts[idx] >= 4) continue
    counts[idx]++
    hand.push(n)
  }
  hand.sort((a,b)=>a-b)
  return hand
}

function makeProblem({ kinds, spawnMode, chiitoiEnabled, multiWaitOnly }) {
  const maxTries = 30000
  for (let t = 0; t < maxTries; t++) {
    let hand
    if (spawnMode === 'randomTiles') {
      hand = generateHand13RandomTiles()
    } else {
      const allowedArr = pickAllowedKindsConsecutive(kinds)
      hand = generateHand13FromKinds(allowedArr)
    }

    const waits = waitsForHand13(hand, chiitoiEnabled)
    if (waits.length === 0) continue
    if (multiWaitOnly && waits.length < 3) continue

    return { hand, waits }
  }

  // fallback
  const hand = [4,4,4,4,5,5,6,6,6,6,7,7,8].sort((a,b)=>a-b)
  const waits = waitsForHand13(hand, chiitoiEnabled)
  return { hand, waits }
}

/**
 * --- App ---
 */
export default function App() {
const [kinds, setKinds] = useState(5)                 // ← 5
const [spawnMode, setSpawnMode] = useState('consecutiveKinds') // ← 連続n種類
const [chiitoiEnabled, setChiitoiEnabled] = useState(false)    // ← 七対子含まない
const [multiWaitOnly, setMultiWaitOnly] = useState(true)       // ← 待ち3種類以上のみ


  const [problemId, setProblemId] = useState(1)
  const [{ hand, waits }, setProblem] = useState(() =>
    makeProblem({ kinds: 9, spawnMode: 'consecutiveKinds', chiitoiEnabled: true, multiWaitOnly: false })
  )

  const [selected, setSelected] = useState(() => new Set())
  const [status, setStatus] = useState('idle') // 'idle' | 'correct' | 'incorrect'
  const [revealWrong, setRevealWrong] = useState(false)

  // 正解演出（短時間だけON）
  const [showCorrectFx, setShowCorrectFx] = useState(false)

  const selectedArr = useMemo(() => Array.from(selected).sort((a,b)=>a-b), [selected])

  const regenerate = useCallback(() => {
    const p = makeProblem({ kinds, spawnMode, chiitoiEnabled, multiWaitOnly })
    setProblem(p)
    setSelected(new Set())
    setStatus('idle')
    setRevealWrong(false)
    setShowCorrectFx(false)
    setProblemId(x => x + 1) // 回答欄リマウントでフォーカス残り対策
  }, [chiitoiEnabled, kinds, multiWaitOnly, spawnMode])

  const toggle = useCallback((n) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })
  }, [])

  const submit = useCallback(() => {
    const correct = waits.length === selected.size && waits.every(n => selected.has(n))

    if (correct) {
      setStatus('correct')
      setRevealWrong(false)
      setShowCorrectFx(true)

      // 正解演出 → 次の問題
      window.setTimeout(() => {
        regenerate()
      }, 520)
    } else {
      setStatus('incorrect')
      setRevealWrong(true)
      setShowCorrectFx(false)
    }
  }, [regenerate, selected, waits])

  // Keyboard: 1-9 toggle, Enter submit, N next when incorrect
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault()
        toggle(Number(e.key))
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        submit()
        return
      }
      if (e.key === 'n' || e.key === 'N') {
        if (status === 'incorrect') regenerate()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [regenerate, status, submit, toggle])

  // Settings changed => regenerate
  useEffect(() => {
    regenerate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kinds, spawnMode, chiitoiEnabled, multiWaitOnly])

  const highlightWait = useCallback((n) => {
    // 不正解時の正解表示 or 正解演出中にハイライト
    const should = revealWrong || showCorrectFx
    return should && waits.includes(n)
  }, [revealWrong, showCorrectFx, waits])

  return (
    <div className="page">
      <header className="header">
        <div className="left">
          <div className="title">メンチン多面張 crazy training</div>
          <div className="sub">タップ/数字キーで候補ON/OFF｜Enterで判定</div>
        </div>

        <div className="right">
          <div className="control">
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ minWidth: 240 }}>
                <div className="label">
                  種類数: <span className="mono">{kinds}</span>
                  {spawnMode === 'randomTiles' ? <span className="small">（ランダム枚では未使用）</span> : null}
                </div>
                <input
                  className="range"
                  type="range"
                  min="4"
                  max="9"
                  step="1"
                  value={kinds}
                  onChange={(e) => setKinds(Number(e.target.value))}
                  disabled={spawnMode === 'randomTiles'}
                />
              </div>

              <div>
                <div className="label">出題方式</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    className={'btn ' + (spawnMode === 'consecutiveKinds' ? 'primary' : '')}
                    onClick={() => setSpawnMode('consecutiveKinds')}
                    type="button"
                  >
                    連続n種類から出題
                  </button>
                  <button
                    className={'btn ' + (spawnMode === 'randomTiles' ? 'primary' : '')}
                    onClick={() => setSpawnMode('randomTiles')}
                    type="button"
                  >
                    ランダム枚から出題
                  </button>
                </div>
              </div>

              <div>
                <div className="label">七対子</div>
                <button
                  className={'btn ' + (chiitoiEnabled ? 'primary' : '')}
                  onClick={() => setChiitoiEnabled(v => !v)}
                  type="button"
                >
                  {chiitoiEnabled ? '含む' : '含まない'}
                </button>
              </div>

              <div>
                <div className="label">限定モード</div>
                <button
                  className={'btn ' + (multiWaitOnly ? 'primary' : '')}
                  onClick={() => setMultiWaitOnly(v => !v)}
                  type="button"
                >
                  待ち3種類以上のみ
                </button>
              </div>
            </div>
          </div>

          <div className="btnRow">
            <button className="btn" onClick={regenerate}>次の問題</button>
            <button className="btn primary" onClick={submit}>回答 (Enter)</button>
          </div>
        </div>
      </header>

      <section className="panel">
        <div className="panelTitle">問題</div>
          <div className="tileRow tight handRow">
            {hand.map((n, i) => (
              <Tile key={i} n={n} className="handTile" />
            ))}
          </div>
      </section>

      <section className="panel answerPanel">
        <div className="panelTitle">回答</div>

        {/* 正解演出（青い薄い丸○） */}
        {showCorrectFx && <div className="correctPulse" aria-hidden="true" />}

        {/* key=problemId で毎回リマウント（青枠残り対策） */}
        <div key={problemId} className="tileRow tight">
          {PINZU.map((n) => {
            const isSel = selected.has(n)
            return (
              <Tile
                key={n}
                n={n}
                dim={!isSel}
                highlight={highlightWait(n)}
                onClick={() => toggle(n)}
              />
            )
          })}
        </div>

        <div className="infoLine">
          <div>
            選択中: {selectedArr.length ? selectedArr.map(n => `${n}p`).join(', ') : '（なし）'}
          </div>
          {status === 'correct' && <div className="badge ok">正解</div>}
          {status === 'incorrect' && <div className="badge ng">不正解</div>}
        </div>

        {revealWrong && (
          <div className="reveal">
            正解: <b>{waits.map(n => `${n}p`).join(', ')}</b>
            <span className="hint">（Nキーで次の問題）</span>
          </div>
        )}
      </section>
    </div>
  )
}
