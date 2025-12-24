import { IEmail, IEmailEntity } from "./interfaces";
import { IEntityBaseDependencies, makeBaseEntity } from "@/shared/utils/entities";
import { EmailStream, EmailStatus } from "@/shared/enums";

/**
 * RFC 5322 Email validation regex
 * Simplified pattern for basic email validation
 */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Email Entity Factory
 *
 * Creates an Email entity class with business logic for email lifecycle management.
 *
 * @param deps - Entity dependencies (generateId function)
 * @returns Email entity class
 */
export const makeEmailEntity = (
  deps: IEntityBaseDependencies
): new (data?: Partial<IEmail>) => IEmailEntity => {
  return class extends makeBaseEntity(deps) implements IEmailEntity {
    private _to: string[];
    private _cc: string[];
    private _bcc: string[];
    private _subject: string;
    private _htmlBody: string;
    private _textBody: string;
    private _stream: EmailStream;
    private _status: EmailStatus;
    private _messageId: string;
    private _sesRequestId: string;
    private _organizationId: string;
    private _userId: string;
    private _sentAt: Date;
    private _deliveredAt: Date;
    private _errorMessage: string;
    private _metadata: Record<string, any>;

    constructor(data?: Partial<IEmail>) {
      super(data);

      // Required fields with defaults
      this._to = data?.to || [];
      this._cc = data?.cc || [];
      this._bcc = data?.bcc || [];
      this._subject = data?.subject || '';
      this._htmlBody = data?.htmlBody || '';
      this._textBody = data?.textBody || '';
      this._stream = data?.stream || EmailStream.TRANSACTIONAL;
      this._status = data?.status || EmailStatus.PENDING;
      this._messageId = data?.messageId || '';
      this._sesRequestId = data?.sesRequestId || '';
      this._organizationId = data?.organizationId || '';
      this._userId = data?.userId || '';
      this._sentAt = data?.sentAt || new Date(0);
      this._deliveredAt = data?.deliveredAt || new Date(0);
      this._errorMessage = data?.errorMessage || '';
      this._metadata = data?.metadata || {};
    }

    // Getters
    get to(): string[] {
      return this._to;
    }

    get cc(): string[] {
      return this._cc;
    }

    get bcc(): string[] {
      return this._bcc;
    }

    get subject(): string {
      return this._subject;
    }

    get htmlBody(): string {
      return this._htmlBody;
    }

    get textBody(): string {
      return this._textBody;
    }

    get stream(): EmailStream {
      return this._stream;
    }

    get status(): EmailStatus {
      return this._status;
    }

    get messageId(): string {
      return this._messageId;
    }

    get sesRequestId(): string {
      return this._sesRequestId;
    }

    get organizationId(): string {
      return this._organizationId;
    }

    get userId(): string {
      return this._userId;
    }

    get sentAt(): Date {
      return this._sentAt;
    }

    get deliveredAt(): Date {
      return this._deliveredAt;
    }

    get errorMessage(): string {
      return this._errorMessage;
    }

    get metadata(): Record<string, any> {
      return this._metadata;
    }

    // Setters
    set to(value: string[]) {
      this._to = value;
      this.update();
    }

    set cc(value: string[]) {
      this._cc = value;
      this.update();
    }

    set bcc(value: string[]) {
      this._bcc = value;
      this.update();
    }

    set subject(value: string) {
      this._subject = value;
      this.update();
    }

    set htmlBody(value: string) {
      this._htmlBody = value;
      this.update();
    }

    set textBody(value: string) {
      this._textBody = value;
      this.update();
    }

    set stream(value: EmailStream) {
      this._stream = value;
      this.update();
    }

    set status(value: EmailStatus) {
      this._status = value;
      this.update();
    }

    set messageId(value: string) {
      this._messageId = value;
      this.update();
    }

    set sesRequestId(value: string) {
      this._sesRequestId = value;
      this.update();
    }

    set organizationId(value: string) {
      this._organizationId = value;
      this.update();
    }

    set userId(value: string) {
      this._userId = value;
      this.update();
    }

    set sentAt(value: Date) {
      this._sentAt = value;
      this.update();
    }

    set deliveredAt(value: Date) {
      this._deliveredAt = value;
      this.update();
    }

    set errorMessage(value: string) {
      this._errorMessage = value;
      this.update();
    }

    set metadata(value: Record<string, any>) {
      this._metadata = value;
      this.update();
    }

    // Business logic methods

    validateRecipients(): boolean {
      const allRecipients = this.getAllRecipients();

      if (allRecipients.length === 0) {
        return false;
      }

      return allRecipients.every(email => EMAIL_REGEX.test(email.trim()));
    }

    validateContent(): boolean {
      return !!(this._htmlBody || this._textBody);
    }

    canSend(): boolean {
      return this.validateRecipients() && this.validateContent() && !!this._subject;
    }

    getAllRecipients(): string[] {
      return [
        ...this._to,
        ...(this._cc || []),
        ...(this._bcc || []),
      ];
    }

    markAsSent(messageId: string, sesRequestId: string): void {
      this._messageId = messageId;
      this._sesRequestId = sesRequestId;
      this._status = EmailStatus.SENT;
      this._sentAt = new Date();
      this.update(); // Update updatedAt timestamp
    }

    markAsDelivered(deliveredAt: Date): void {
      this._status = EmailStatus.DELIVERED;
      this._deliveredAt = deliveredAt;
      this.update();
    }

    markAsFailed(errorMessage: string): void {
      this._status = EmailStatus.FAILED;
      this._errorMessage = errorMessage;
      this.update();
    }

    markAsBounced(): void {
      this._status = EmailStatus.BOUNCED;
      this.update();
    }

    markAsComplained(): void {
      this._status = EmailStatus.COMPLAINED;
      this.update();
    }

    markAsRejected(errorMessage: string): void {
      this._status = EmailStatus.REJECTED;
      this._errorMessage = errorMessage;
      this.update();
    }

    toObject(): IEmail {
      return {
        ...super.toObject(),
        to: this._to,
        cc: this._cc,
        bcc: this._bcc,
        subject: this._subject,
        htmlBody: this._htmlBody,
        textBody: this._textBody,
        stream: this._stream,
        status: this._status,
        messageId: this._messageId,
        sesRequestId: this._sesRequestId,
        organizationId: this._organizationId,
        userId: this._userId,
        sentAt: this._sentAt,
        deliveredAt: this._deliveredAt,
        errorMessage: this._errorMessage,
        metadata: this._metadata,
      };
    }
  };
};
