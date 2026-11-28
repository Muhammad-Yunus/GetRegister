export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'GetRegister API',
    version: '1.1.0',
    description:
      'REST API & WebSocket (Socket.IO) documentation for GetRegister — universal electronic datasheet & register table parser that extracts memory addresses, offsets, and bitmasks directly from PDF or image datasheets into bare-metal header files.',
  },
  servers: [
    {
      url: '/',
      description: 'Current GetRegister Server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Server status & diagnostics' },
    { name: 'Auth', description: 'User registration, login, and session management' },
    { name: 'Parser', description: 'AI datasheet register extraction with real-time Socket.IO streaming' },
    { name: 'History', description: 'Saved parsing sessions, datasheets, and C header exports' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'HMAC-Token',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          email: { type: 'string', format: 'email', example: 'firmware@example.com' },
          name: { type: 'string', example: 'Ari Wibowo' },
          role: { type: 'string', example: 'engineer' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          token: { type: 'string' },
          expiresAt: { type: 'integer' },
          user: { $ref: '#/components/schemas/User' },
        },
      },
      ParsingLogEntry: {
        type: 'object',
        properties: {
          level: { type: 'string', enum: ['OK', 'INFO', 'WARN', 'ERR'] },
          message: { type: 'string', example: 'Detected RDDPM register at 0x0A' },
          timestamp: { type: 'string', example: '02:25:10' },
        },
      },
      ParseRequest: {
        type: 'object',
        required: ['fileName', 'targetLanguage'],
        properties: {
          fileName: { type: 'string', example: 'ST7789V.pdf' },
          mimeType: { type: 'string', example: 'application/pdf' },
          fileBase64: {
            type: 'string',
            description: 'Base64-encoded PDF or register table image (PNG/JPEG/WEBP).',
          },
          useSampleDatasheet: {
            type: 'boolean',
            description: 'When true, parses the built-in STM32F4 USART_SR register map reference.',
          },
          targetLanguage: { type: 'string', example: 'C (Header)' },
          socketId: {
            type: 'string',
            description: 'Active Socket.IO connection ID to receive real-time parse:log and parse:code:line events.',
          },
        },
      },
      ParsingHistoryItem: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          fileName: { type: 'string' },
          detectedDevice: { type: 'string', example: 'ST7789V (SPI / 8080 Parallel)' },
          targetLanguage: { type: 'string' },
          registerName: { type: 'string' },
          baseAddress: { type: 'string' },
          bitfieldCount: { type: 'integer' },
          datasheetId: { type: 'integer', nullable: true },
          logs: {
            type: 'array',
            items: { $ref: '#/components/schemas/ParsingLogEntry' },
          },
          generatedCode: { type: 'string' },
          createdAt: { type: 'integer' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Check API health',
        responses: {
          '200': {
            description: 'Server is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'ok' },
                    service: { type: 'string', example: 'GetRegister' },
                    timestamp: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create a new user account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password', 'name'],
                properties: {
                  name: { type: 'string', example: 'Ari Wibowo' },
                  email: { type: 'string', format: 'email', example: 'ari@embedded.dev' },
                  password: { type: 'string', minLength: 6, example: 'SecretPass123' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Account created and signed in',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } },
            },
          },
          '400': { description: 'Validation error' },
          '409': { description: 'Email already registered' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in with email and password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Authenticated',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } },
            },
          },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Invalidate current session token',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Signed out' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get currently signed-in user profile',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': {
            description: 'User profile',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/parse': {
      post: {
        tags: ['Parser'],
        summary: 'Parse any electronic component datasheet PDF or image and stream code via Socket.IO',
        description:
          'Automatically identifies the part, bus interface, addresses, offsets, and bitfields from the uploaded datasheet and streams real-time `parse:log`, `parse:code:line`, and `parse:complete` events to the provided `socketId`.',
        security: [{ BearerAuth: [] }, {}],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ParseRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Parsing completed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ParsingHistoryItem' },
              },
            },
          },
          '400': { description: 'Invalid input' },
          '500': { description: 'AI parsing failure' },
        },
      },
    },
    '/api/history': {
      get: {
        tags: ['History'],
        summary: 'List parsing history for the signed-in user',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': {
            description: 'History list',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    items: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/ParsingHistoryItem' },
                    },
                  },
                },
              },
            },
          },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/history/{id}': {
      get: {
        tags: ['History'],
        summary: 'Get a single parsing history entry',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          '200': {
            description: 'History entry',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ParsingHistoryItem' },
              },
            },
          },
          '404': { description: 'Not found' },
        },
      },
      delete: {
        tags: ['History'],
        summary: 'Delete a saved parsing history entry',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          '200': { description: 'Deleted' },
          '404': { description: 'Not found' },
        },
      },
    },
    '/api/history/{id}/export': {
      get: {
        tags: ['History'],
        summary: 'Download generated C header (.h) file for a saved history entry',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          '200': {
            description: 'C header file download',
            content: {
              'text/plain': {
                schema: { type: 'string' },
              },
            },
          },
          '404': { description: 'Not found' },
        },
      },
    },
    '/api/datasheets/{id}/file': {
      get: {
        tags: ['History'],
        summary: 'Fetch stored datasheet PDF or image belonging to the user',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          '200': { description: 'Binary datasheet file stream' },
          '404': { description: 'Not found' },
        },
      },
    },
  },
};
