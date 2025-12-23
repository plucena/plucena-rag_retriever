import { Request, Response, NextFunction } from 'express';
import session from 'express-session';

const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'AkeJHzppLn1rIv1S';

export interface AuthenticatedRequest extends Request {
  isAuthenticated?: boolean;
}

declare module 'express-session' {
  interface SessionData {
    authenticated?: boolean;
  }
}

export function isAuthenticated(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  // Check if user is authenticated via session
  if (req.session && req.session.authenticated) {
    req.isAuthenticated = true;
    return next();
  }

  // If accessing auth endpoints, allow them
  if (req.path === '/api/auth/login' || req.path === '/api/auth/check' || req.path === '/api/auth/logout') {
    return next();
  }

  // For API routes (non-auth), return 401
  if (req.path.startsWith('/api/')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // For all other routes (HTML pages), let them through to React app
  return next();
}

export function setupAuth(app: any) {
  // Setup trust proxy for Replit's iframe environment
  app.set('trust proxy', 1);
  
  // Setup session middleware with iframe-compatible settings
  app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback-secret-for-dev-only',
    resave: false,
    saveUninitialized: false, // Don't save empty sessions
    name: 'sessionId',
    cookie: {
      secure: true, // Required for sameSite: 'none' in iframe
      httpOnly: true,
      sameSite: 'none', // Required for third-party iframe contexts
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      path: '/'
    }
  }));

  // Login endpoint
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { username, password } = req.body;
    
    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      req.session.authenticated = true;
      req.session.save((err) => {
        if (err) {
          console.error('Session save error:', err);
          return res.status(500).json({ error: 'Session error' });
        }
        res.json({ 
          success: true, 
          message: 'Login successful',
          sessionId: req.sessionID 
        });
      });
    } else {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  });

  // Check authentication status
  app.get('/api/auth/check', (req: Request, res: Response) => {
    const authenticated = req.session && req.session.authenticated;
    res.json({ 
      authenticated: !!authenticated,
      sessionId: req.sessionID
    });
  });

  // Logout endpoint
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    req.session?.destroy((err: any) => {
      if (err) {
        return res.status(500).json({ error: 'Logout failed' });
      }
      res.json({ success: true, message: 'Logged out successfully' });
    });
  });
}