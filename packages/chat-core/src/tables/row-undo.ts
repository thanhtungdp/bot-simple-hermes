type Undo = () => Promise<void>
const MAX_STEPS = 50

/** Các bước vừa làm trong bảng, để hoàn tác lần lượt từ bước cuối. */
export class UndoSteps {
  private steps: Undo[] = []

  constructor(
    private readonly onChange: (canUndo: boolean) => void,
    private readonly report: (error: unknown) => void,
  ) {}

  add(undo: Undo) {
    this.steps = [...this.steps.slice(1 - MAX_STEPS), undo]
    this.onChange(true)
  }

  async undo() {
    const last = this.steps.pop()
    this.onChange(this.steps.length > 0)
    try {
      await last?.()
    } catch (error) {
      this.report(error)
    }
  }
}
