export class OutboundDeclinedError extends Error {
  constructor(readonly phase: 'read' | 'write') {
    super(phase === 'read' ? 'Lookup cancelled' : 'Write cancelled');
    this.name = 'OutboundDeclinedError';
  }
}
export class TemplateRetiredError extends Error {
  constructor(readonly admin: boolean) {
    super(admin ? 'Retired by an Admin. An Admin must restore it before you can join.' : 'Retired; needs Admin or quorum re-trust.');
    this.name = 'TemplateRetiredError';
  }
}
