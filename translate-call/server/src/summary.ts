const SUMMARY_MODEL = 'gemini-2.0-flash'

export async function generateCallSummary(apiKey: string, transcript: string): Promise<string> {
  const trimmed = transcript.trim()
  if (!trimmed) {
    return 'Нет данных для резюме — транскрипция пуста.'
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${SUMMARY_MODEL}:generateContent` +
    `?key=${encodeURIComponent(apiKey)}`

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Ниже транскрипция двустороннего разговора (с переводом). Составь краткое резюме на русском языке:
- О чём говорили
- К каким договорённостям пришли
- Какие действия нужно выполнить (если есть)

Транскрипция:
${trimmed}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 1024,
      },
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Gemini summary failed: ${res.status} ${err.slice(0, 200)}`)
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  if (!text) throw new Error('Gemini вернул пустой ответ')
  return text
}
