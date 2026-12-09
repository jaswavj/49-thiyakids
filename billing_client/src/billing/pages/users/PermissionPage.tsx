import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { usersApi, usersData, usersError } from '../../../api/users/users-api-service';
import { saveLoginDataAction } from '../../../login/components/state/loginSlice';
import { RootState } from '../../../state/store';
import '../master/Master.css';
import './Users.css';
import PermissionTiles, { PermissionBar, type PermItem } from './PermissionTiles';

type Kind = 'module' | 'special';
type UserOpt = { id: number; name: string };
type CompanyOpt = { id: number; name: string };
type Perms = { userId: number; name: string; all: PermItem[]; selectedIds: number[] };

const PermissionPage: React.FC<{ kind: Kind }> = ({ kind }) => {
  const isModule = kind === 'module';
  const dispatch = useDispatch();
  const loginUserId = Number(useSelector((s: RootState) => s.loginData.id)) || 0;
  const isAdmin = Number(useSelector((s: RootState) => s.loginData.isAdmin)) === 1;
  const loginBranchId = Number(useSelector((s: RootState) => s.loginData.branchId)) || 0;
  const [companies, setCompanies] = useState<CompanyOpt[]>([]);
  const [branchId, setBranchId] = useState('');
  const [users, setUsers] = useState<UserOpt[]>([]);
  const [userId, setUserId] = useState('');
  const [items, setItems] = useState<PermItem[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  const current = useMemo(
    () => users.find((u) => String(u.id) === userId),
    [users, userId]
  );

  useEffect(() => {
    if (!isAdmin) {
      usersApi.list()
        .then((res) => setUsers(usersData<UserOpt[]>(res) || []))
        .catch((err) => toast.error(usersError(err, 'Could not load users')));
      return;
    }
    usersApi.companies()
      .then((res) => {
        const rows = usersData<CompanyOpt[]>(res) || [];
        setCompanies(rows);
        setBranchId((prev) => prev || (loginBranchId ? String(loginBranchId) : (rows[0] ? String(rows[0].id) : '')));
      })
      .catch((err) => toast.error(usersError(err, 'Could not load companies')));
  }, [isAdmin, loginBranchId]);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }
    setUserId('');
    setItems([]);
    setSelected([]);
    if (!branchId) {
      setUsers([]);
      return;
    }
    usersApi.list(Number(branchId))
      .then((res) => setUsers(usersData<UserOpt[]>(res) || []))
      .catch((err) => toast.error(usersError(err, 'Could not load users')));
  }, [isAdmin, branchId]);

  const load = async (id: string) => {
    setUserId(id);
    if (!id) {
      setItems([]);
      setSelected([]);
      return;
    }
    try {
      const res = isModule ? await usersApi.permissions(Number(id)) : await usersApi.specialPermissions(Number(id));
      const data = usersData<Perms>(res);
      setItems(data.all || []);
      setSelected((data.selectedIds || []).map(Number));
    } catch (err) {
      toast.error(usersError(err, 'Could not load permissions'));
    }
  };

  const toggle = (id: number) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const save = async () => {
    if (!userId) {
      toast.warning('Choose a user');
      return;
    }
    setBusy(true);
    try {
      if (isModule) {
        await usersApi.savePermissions(Number(userId), selected);
      } else {
        await usersApi.saveSpecialPermissions(Number(userId), selected);
      }
      toast.success('Permissions updated');
      if (isModule && Number(userId) === loginUserId) {
        dispatch(saveLoginDataAction({ moduleIds: selected }));
      }
    } catch (err) {
      toast.error(usersError(err, 'Could not update permissions'));
    } finally {
      setBusy(false);
    }
  };

  const initial = (current?.name || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="mst-page">
      <h2 className="mst-title">
        <i className={isModule ? 'fas fa-key' : 'fas fa-unlock'} />
        {isModule ? 'Module Permission' : 'Special Permission'}
      </h2>

      <div className="mst-card" style={{ marginBottom: 12 }}>
        <div className="mst-card-h">{isAdmin ? 'Choose company and user' : 'Choose user'}</div>
        <div className="mst-card-b">
          <div className="usr-picker">
            <span className="usr-avatar">{userId ? initial : <i className="fas fa-user" />}</span>
            <div className={isAdmin ? 'usr-picker-grid' : undefined} style={{ flex: 1, minWidth: 0 }}>
              {isAdmin && (
                <div className="mst-fg">
                  <label>Company</label>
                  <select
                    className="mst-sel"
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                  >
                    <option value="">Select company</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="mst-fg">
                <label>Staff member</label>
                <select
                  className="mst-sel"
                  value={userId}
                  onChange={(e) => load(e.target.value)}
                  disabled={isAdmin && !branchId}
                >
                  <option value="">{isAdmin && !branchId ? 'Select a company first' : 'Select a user to edit access'}</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {!userId ? (
        <div className="mst-card">
          <div className="usr-empty">
            <i className={isModule ? 'fas fa-layer-group' : 'fas fa-unlock-alt'} />
            <p>
              {isAdmin && !branchId
                ? 'Select a company, then a user to view and update permissions.'
                : `Select a user to view and update ${isModule ? 'menu' : 'special'} permissions.`}
            </p>
          </div>
        </div>
      ) : (
        <div className="mst-card">
          <div className="mst-card-h">
            <span>{isModule ? 'Menu access' : 'Special permissions'} for {current?.name || 'user'}</span>
          </div>
          <div className="mst-card-b">
            <PermissionBar
              selected={selected.length}
              total={items.length}
              onSelectAll={() => setSelected(items.map((m) => m.id))}
              onClear={() => setSelected([])}
              disabled={busy}
            />
            <PermissionTiles
              items={items}
              selected={selected}
              onToggle={toggle}
              onSet={setSelected}
              emptyText={isModule ? 'No modules found.' : 'No special permissions found.'}
            />
            <div className="usr-save-row">
              <button className="mst-btn mst-btn-primary" type="button" disabled={busy} onClick={save}>
                {busy ? 'Saving…' : 'Save permissions'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const ModulePermissionPage: React.FC = () => <PermissionPage kind="module" />;
export const SpecialPermissionPage: React.FC = () => <PermissionPage kind="special" />;

export default ModulePermissionPage;
