import { useEffect, useState } from 'react';
import { billingApi } from '../../api/billing/billing-api-service';

export const useShopFlags = () => {
  const [isTax, setIsTax] = useState(true);
  const [isEnableCommission, setIsEnableCommission] = useState(true);

  useEffect(() => {
    billingApi
      .options()
      .then((res: any) => {
        if (!res?.success || !res.data) return;
        setIsTax(res.data.isTax !== 0);
        setIsEnableCommission(res.data.isEnableCommission !== 0);
      })
      .catch(() => undefined);
  }, []);

  return { isTax, isEnableCommission };
};
