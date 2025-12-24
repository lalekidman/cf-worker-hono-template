import { AwsClient } from 'aws4fetch';
import { ISESClient, ISendEmailRequest, ISendEmailResponse } from '@/email-management/ports/ses-client.port';

/**
 * AWS SES Client
 *
 * Implements AWS SES v2 HTTP API integration with SigV4 signing.
 * Uses aws4fetch library for request signing.
 */
export class SESClient implements ISESClient {
  private readonly awsClient: AwsClient;
  private readonly endpoint: string;

  constructor(
    private readonly accessKeyId: string,
    private readonly secretAccessKey: string,
    private readonly region: string = 'us-east-1'
  ) {
    // Initialize AWS client for SigV4 signing
    this.awsClient = new AwsClient({
      accessKeyId: this.accessKeyId,
      secretAccessKey: this.secretAccessKey,
      region: this.region,
      service: 'ses',
    });

    // SES v2 API endpoint
    this.endpoint = `https://email.${this.region}.amazonaws.com`;
  }

  /**
   * Send an email via AWS SES v2 SendEmail API
   *
   * @param request - Email request parameters
   * @returns SES response with messageId and requestId
   * @throws Error if SES API returns an error
   */
  async sendEmail(request: ISendEmailRequest): Promise<ISendEmailResponse> {
    const url = `${this.endpoint}/v2/email/outbound-emails`;

    // Build SES API request body
    const body = {
      FromEmailAddress: request.from,
      Destination: {
        ToAddresses: request.to,
        ...(request.cc && request.cc.length > 0 && { CcAddresses: request.cc }),
        ...(request.bcc && request.bcc.length > 0 && { BccAddresses: request.bcc }),
      },
      Content: {
        Simple: {
          Subject: {
            Data: request.subject,
            Charset: 'UTF-8',
          },
          Body: {
            ...(request.htmlBody && {
              Html: {
                Data: request.htmlBody,
                Charset: 'UTF-8',
              },
            }),
            ...(request.textBody && {
              Text: {
                Data: request.textBody,
                Charset: 'UTF-8',
              },
            }),
          },
        },
      },
      ConfigurationSetName: request.configurationSetName,
      ...(request.replyTo && request.replyTo.length > 0 && {
        ReplyToAddresses: request.replyTo,
      }),
      ...(request.tags && request.tags.length > 0 && {
        EmailTags: request.tags,
      }),
    };

    try {
      // Sign and send the request
      const response = await this.awsClient.fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      // Check if request was successful
      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(
          `SES API error (${response.status}): ${errorBody}`
        );
      }

      // Parse response
      const responseData = await response.json<{
        MessageId: string;
      }>();

      // Extract request ID from response headers
      const requestId = response.headers.get('x-amzn-requestid') || 'unknown';

      return {
        messageId: responseData.MessageId,
        requestId: requestId,
      };
    } catch (error) {
      console.error('SES sendEmail error:', error);
      throw new Error(
        `Failed to send email via SES: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Send a raw MIME email via AWS SES v2 SendRawEmail API
   *
   * Used for advanced email features like attachments.
   *
   * @param rawMessage - Raw MIME message (RFC 5322 format, base64 encoded)
   * @param configurationSetName - Configuration Set name
   * @returns SES response with messageId and requestId
   * @throws Error if SES API returns an error
   */
  async sendRawEmail(
    rawMessage: string,
    configurationSetName: string
  ): Promise<ISendEmailResponse> {
    const url = `${this.endpoint}/v2/email/outbound-emails`;

    const body = {
      Content: {
        Raw: {
          Data: rawMessage, // Must be base64 encoded
        },
      },
      ConfigurationSetName: configurationSetName,
    };

    try {
      const response = await this.awsClient.fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(
          `SES API error (${response.status}): ${errorBody}`
        );
      }

      const responseData = await response.json<{
        MessageId: string;
      }>();

      const requestId = response.headers.get('x-amzn-requestid') || 'unknown';

      return {
        messageId: responseData.MessageId,
        requestId: requestId,
      };
    } catch (error) {
      console.error('SES sendRawEmail error:', error);
      throw new Error(
        `Failed to send raw email via SES: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
