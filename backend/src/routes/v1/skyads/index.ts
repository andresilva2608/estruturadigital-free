import { Router } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { checkFeature } from '../../../middleware/feature';
import accountsRoutes from './accounts';
import oauthRoutes from './oauth';
import dashboardRoutes from './dashboard';

const router = Router();

// OAuth + admin status (enhanced Meta integration)
router.use('/', oauthRoutes);


router.use(authMiddleware('admin'));
router.use(checkFeature('skyads'));

router.use('/accounts', accountsRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
