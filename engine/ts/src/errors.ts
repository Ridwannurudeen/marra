export class EngineError extends Error {
  readonly stage: string;
  readonly validationCheck: string;

  constructor(stage: string, validationCheck = stage) {
    super(stage);
    this.name = "EngineError";
    this.stage = stage;
    this.validationCheck = validationCheck;
  }
}

export function reject(stage: string, validationCheck = stage): never {
  throw new EngineError(stage, validationCheck);
}
