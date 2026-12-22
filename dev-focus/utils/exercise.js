// Micro-exercises for breaks. Pure functions, `now` in ms.
// Saved states refer to routines and areas by index: only append.

export const AREAS = ['Cổ', 'Vai', 'Cổ tay', 'Lưng trên', 'Mắt', 'Đứng, đi lại']
export const ALL_AREAS = (1 << AREAS.length) - 1

// One routine per area, about 2 minutes, steps of 20-40 s.
export const ROUTINES = [
  {
    area: 0, name: 'Cổ',
    steps: [
      ['Ngồi thẳng, từ từ cúi đầu, cằm về phía ngực.', 30],
      ['Nghiêng đầu sang phải, tai về phía vai. Giữ nhẹ.', 30],
      ['Nghiêng đầu sang trái, giữ nhẹ nhàng.', 30],
      ['Thu cằm vào, đầu lùi ra sau, rồi thả lỏng.', 30],
    ],
  },
  {
    area: 1, name: 'Vai',
    steps: [
      ['Nhún hai vai lên gần tai rồi thả xuống.', 30],
      ['Xoay vai ra sau thành vòng tròn lớn, chậm.', 30],
      ['Xoay vai về phía trước, chậm rãi.', 30],
      ['Kéo tay ngang ngực, giữ, rồi đổi tay.', 30],
    ],
  },
  {
    area: 2, name: 'Cổ tay',
    steps: [
      ['Duỗi tay ra trước, kéo nhẹ các ngón về phía bạn.', 30],
      ['Úp bàn tay xuống, kéo nhẹ mu bàn tay vào.', 30],
      ['Xoay cổ tay thành vòng tròn, cả hai chiều.', 30],
      ['Nắm tay lại rồi xoè rộng các ngón, lặp lại.', 30],
    ],
  },
  {
    area: 3, name: 'Lưng',
    steps: [
      ['Đan tay, đẩy ra trước, cong nhẹ lưng trên.', 30],
      ['Ép hai bả vai về phía sau, giữ rồi thả.', 30],
      ['Ngồi thẳng, xoay người sang phải, thở đều.', 30],
      ['Xoay người sang trái, thở đều.', 30],
    ],
  },
  {
    area: 4, name: 'Mắt',
    steps: [
      ['Nhìn ra xa ít nhất 6 m, thả lỏng mắt.', 40],
      ['Chớp mắt chậm nhiều lần.', 20],
      ['Đưa mắt lên, xuống, sang trái, sang phải.', 30],
      ['Nhắm mắt, thở chậm và thư giãn.', 30],
    ],
  },
  {
    area: 5, name: 'Đi lại',
    steps: [
      ['Đứng dậy, vươn hai tay lên cao.', 20],
      ['Đi lại quanh phòng hoặc đi lấy nước.', 40],
      ['Đứng thẳng, nhón gót lên xuống chậm.', 30],
      ['Hít thở sâu, thả lỏng hai vai.', 30],
    ],
  },
]

export const routineSeconds = (id) => ROUTINES[id].steps.reduce((n, [, sec]) => n + sec, 0)
export const isRoutine = (id) => Number.isInteger(id) && id >= 0 && id < ROUTINES.length

// The next routine after `last` whose area is switched on, in rotation.
export function pickRoutine(areas, last) {
  for (let i = 1; i <= ROUTINES.length; i++) {
    const id = (((isRoutine(last) ? last : -1) + i) % ROUTINES.length + ROUTINES.length) % ROUTINES.length
    if (areas & (1 << ROUTINES[id].area)) return id
  }
  return 0
}

// A walk through one routine: { id, step, end }. step === steps.length means done.
export const begin = (id, now) => ({ id, step: 0, end: now + ROUTINES[id].steps[0][1] * 1000 })

function goTo(session, step, from) {
  const { steps } = ROUTINES[session.id]
  return step >= steps.length ? { ...session, step: steps.length, end: 0 }
    : { ...session, step, end: from + steps[step][1] * 1000 }
}

export const isDone = (session) => session.step >= ROUTINES[session.id].steps.length

// Moves on by itself when a step's time is up. Returns the same object if nothing changed.
export function sessionAt(session, now) {
  let s = session
  while (!isDone(s) && now >= s.end) s = goTo(s, s.step + 1, s.end)
  return s
}

export const nextStep = (session, now) => (isDone(session) ? session : goTo(session, session.step + 1, now))

export const secondsLeft = (session, now) => (isDone(session) ? 0 : Math.max(0, Math.ceil((session.end - now) / 1000)))

export function stepProgress(session, now) {
  if (isDone(session)) return 1
  const total = ROUTINES[session.id].steps[session.step][1] * 1000
  return Math.min(1, Math.max(0, 1 - (session.end - now) / total))
}
