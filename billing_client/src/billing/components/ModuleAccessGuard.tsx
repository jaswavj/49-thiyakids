import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { RootState } from '../../state/store';
import { defaultAppPath, expandModuleIds, MENU_MODULE, MENU_SUB, moduleIdForPath, ROOT_ONLY_MODULES, ROOT_USER_ID } from '../config/menu.config';
import { routerPathNames } from '../../routes/routerPathNames';

export const DefaultAppRedirect: React.FC = () => {
  const moduleIds = useSelector((s: RootState) => s.loginData.moduleIds || []);
  return <Navigate to={defaultAppPath(moduleIds)} replace />;
};

const ModuleAccessGuard: React.FC = () => {
  const location = useLocation();
  const moduleIds = useSelector((s: RootState) => s.loginData.moduleIds || []);
  const userId = Number(useSelector((s: RootState) => s.loginData.id)) || 0;
  const needed = moduleIdForPath(location.pathname);
  const ids = expandModuleIds(moduleIds);
  if (needed != null && ROOT_ONLY_MODULES.has(needed) && userId !== ROOT_USER_ID) {
    const dest = defaultAppPath(moduleIds);
    return <Navigate to={dest} replace />;
  }
  const exchangeFromBilling = /\/admin\/exchange\/?$/.test(location.pathname)
    && (ids.has(MENU_MODULE.billing) || ids.has(MENU_MODULE.admin) || ids.has(MENU_SUB.exchange));
  if (exchangeFromBilling) {
    return <Outlet />;
  }
  if (needed != null && !ids.has(needed)) {
    const dest = defaultAppPath(moduleIds);
    const destModule = moduleIdForPath(dest);
    return <Navigate to={destModule === needed ? routerPathNames.dashboard : dest} replace />;
  }
  return <Outlet />;
};

export default ModuleAccessGuard;
