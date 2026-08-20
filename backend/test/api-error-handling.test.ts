import { errorResponse, parseBody } from '../src/handlers/http';

describe('HTTP error mapping', () => {
  it('returns a structured validation error for malformed JSON', () => {
    try {
      parseBody('{');
      throw new Error('Expected parseBody to throw');
    } catch (error) {
      const response = errorResponse(error);
      expect(response.statusCode).toBe(400);
      expect(response.body).toContain('VALIDATION_ERROR');
      expect(response.body).not.toContain('stack');
    }
  });
});
