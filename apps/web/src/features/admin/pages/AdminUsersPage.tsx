import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import {
  UserPlus,
  ShieldCheck,
  Coffee,
  AlertCircle,
  CheckCircle2,
  Pencil,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Button } from '../../../shared/ui';
import { useAuth } from '../../auth/context/AuthContext';
import type { UserRole } from '../../auth/api/authApi';
import {
  createStaffUser,
  fetchStaffUsers,
  updateStaffUserCredentials,
  updateStaffUserRole,
  updateStaffUserStatus,
  type StaffUser,
} from '../api/usersApi';

export function AdminUsersPage() {
  const { user: currentUser, refreshSession } = useAuth();
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>('barista');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit modal state
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editRole, setEditRole] = useState<UserRole>('barista');
  const [editIsActive, setEditIsActive] = useState(true);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await fetchStaffUsers();
      setStaff(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar usuarios');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      void loadUsers();
    }
  }, [currentUser?.role, loadUsers]);

  const activeAdminCount = useMemo(
    () => staff.filter((u) => u.role === 'admin' && u.isActive).length,
    [staff],
  );

  if (currentUser && currentUser.role !== 'admin') {
    return <Navigate to="/barista/orders" replace />;
  }

  const openEditModal = (member: StaffUser) => {
    setEditingUser(member);
    setEditUsername(member.username);
    setEditPassword('');
    setShowEditPassword(false);
    setEditRole(member.role);
    setEditIsActive(member.isActive);
    setEditError(null);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setFeedback(null);

    if (password.length < 12) {
      setCreateError('La contraseña debe tener al menos 12 caracteres.');
      return;
    }

    setIsCreating(true);
    try {
      const created = await createStaffUser({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
        role,
      });
      setStaff((prev) => [...prev, created]);
      setFeedback(`Usuario "${created.username}" (${created.role}) creado correctamente.`);
      setIsCreateOpen(false);
      setName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('barista');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'No se pudo crear el usuario');
    } finally {
      setIsCreating(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const normalizedUsername = editUsername.trim().toLowerCase();
    if (normalizedUsername.length < 3) {
      setEditError('El usuario debe tener al menos 3 caracteres.');
      return;
    }
    if (editPassword.length > 0 && editPassword.length < 12) {
      setEditError('La nueva contraseña debe tener al menos 12 caracteres.');
      return;
    }

    setEditError(null);
    setFeedback(null);
    setIsSavingEdit(true);

    try {
      let latest = editingUser;

      const credentialsPayload: { username?: string; password?: string } = {};
      if (normalizedUsername !== editingUser.username) {
        credentialsPayload.username = normalizedUsername;
      }
      if (editPassword.length > 0) {
        credentialsPayload.password = editPassword;
      }

      if (credentialsPayload.username !== undefined || credentialsPayload.password !== undefined) {
        latest = await updateStaffUserCredentials(editingUser.id, credentialsPayload);
      }

      if (editRole !== editingUser.role) {
        latest = await updateStaffUserRole(editingUser.id, editRole);
      }

      if (editIsActive !== editingUser.isActive) {
        latest = await updateStaffUserStatus(editingUser.id, editIsActive);
      }

      setStaff((prev) => prev.map((u) => (u.id === latest.id ? latest : u)));
      setFeedback(`Usuario "${latest.username}" actualizado correctamente.`);
      setEditingUser(null);

      if (latest.id === currentUser?.id) {
        await refreshSession();
      }
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const editingIsLastActiveAdmin =
    editingUser?.role === 'admin' && editingUser.isActive && activeAdminCount <= 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-cream">
          Personal & Roles
        </h1>

        <Button
          variant="gold"
          onClick={() => {
            setCreateError(null);
            setIsCreateOpen(true);
          }}
          leftIcon={<UserPlus className="w-4 h-4" />}
        >
          Nuevo Usuario
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-950/60 border border-red-400/40 text-red-200 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-400/40 text-emerald-200 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}

      {isLoading ? (
        <div className="p-8 text-center text-cream/70 text-sm bg-forest/40 rounded-2xl border border-forest-light">
          Cargando personal...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {staff.map((member) => (
            <div
              key={member.id}
              className={`p-5 rounded-2xl border transition-all bg-forest/70 flex items-start justify-between gap-3 ${
                member.isActive ? 'border-forest-light' : 'border-red-900/50 opacity-75'
              }`}
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-serif text-lg font-bold text-cream">
                    {member.name}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                      member.role === 'admin'
                        ? 'bg-gold/20 text-gold border border-gold/40'
                        : 'bg-forest-light text-cream/85 border border-sage/30'
                    }`}
                  >
                    {member.role === 'admin' ? (
                      <ShieldCheck className="w-3 h-3" />
                    ) : (
                      <Coffee className="w-3 h-3" />
                    )}
                    {member.role}
                  </span>
                  {!member.isActive && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-900/60 text-red-200 uppercase">
                      Inactivo
                    </span>
                  )}
                </div>
                <p className="text-xs text-gold/90 font-mono mt-1">@{member.username}</p>
                <p className="text-xs text-cream/65 mt-0.5">{member.email}</p>
              </div>

              <button
                type="button"
                onClick={() => openEditModal(member)}
                className="p-2 rounded-xl border border-forest-light text-cream/75 hover:text-gold hover:border-gold/50 hover:bg-forest-light/60 transition-colors cursor-pointer shrink-0"
                title={`Editar a ${member.name}`}
                aria-label={`Editar a ${member.name}`}
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Crear Usuario */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-cream text-forest rounded-3xl shadow-2xl border border-cream-dark p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold">Nuevo Usuario</h2>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 rounded-full hover:bg-forest/10 text-forest/70 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ej. Sofía Andrade"
                  className="w-full px-3.5 py-2 rounded-xl border border-cream-dark bg-white text-sm focus:outline-none focus:ring-2 focus:ring-gold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1">
                  Username (para iniciar sesión)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ej. sofia.barista"
                  className="w-full px-3.5 py-2 rounded-xl border border-cream-dark bg-white text-sm focus:outline-none focus:ring-2 focus:ring-gold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1">
                  Email de contacto
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sofia@ritualcoffee.ec"
                  className="w-full px-3.5 py-2 rounded-xl border border-cream-dark bg-white text-sm focus:outline-none focus:ring-2 focus:ring-gold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1">
                  Contraseña (mín. 12 caracteres)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={12}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 12 caracteres"
                    className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-cream-dark bg-white text-sm focus:outline-none focus:ring-2 focus:ring-gold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-sage hover:text-forest cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1.5">
                  Rol
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('barista')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      role === 'barista'
                        ? 'bg-forest text-gold border-forest shadow-xs'
                        : 'bg-white text-forest/75 border-cream-dark hover:border-gold/50'
                    }`}
                  >
                    <Coffee className="w-4 h-4" />
                    <span>Barista</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('admin')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      role === 'admin'
                        ? 'bg-forest text-gold border-forest shadow-xs'
                        : 'bg-white text-forest/75 border-cream-dark hover:border-gold/50'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin</span>
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsCreateOpen(false)}
                  disabled={isCreating}
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="gold" disabled={isCreating}>
                  {isCreating ? 'Creando...' : 'Crear Usuario'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Editar Usuario (Rol y Estado) */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-cream text-forest rounded-3xl shadow-2xl border border-cream-dark p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-xl font-bold">{editingUser.name}</h2>
                <p className="text-xs text-sage font-mono">@{editingUser.username}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-full hover:bg-forest/10 text-forest/70 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1.5">
                  Usuario (username)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-cream-dark bg-white text-sm focus:outline-none focus:ring-2 focus:ring-gold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1.5">
                  Nueva contraseña (opcional, mín. 12 caracteres)
                </label>
                <div className="relative">
                  <input
                    type={showEditPassword ? 'text' : 'password'}
                    maxLength={128}
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="Dejar vacío para mantener la actual"
                    className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-cream-dark bg-white text-sm focus:outline-none focus:ring-2 focus:ring-gold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-sage hover:text-forest cursor-pointer"
                  >
                    {showEditPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1.5">
                  Rol del usuario
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={editingIsLastActiveAdmin}
                    onClick={() => setEditRole('barista')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      editRole === 'barista'
                        ? 'bg-forest text-gold border-forest shadow-xs'
                        : 'bg-white text-forest/75 border-cream-dark hover:border-gold/50'
                    }`}
                  >
                    <Coffee className="w-4 h-4" />
                    <span>Barista</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditRole('admin')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      editRole === 'admin'
                        ? 'bg-forest text-gold border-forest shadow-xs'
                        : 'bg-white text-forest/75 border-cream-dark hover:border-gold/50'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin</span>
                  </button>
                </div>
                {editingIsLastActiveAdmin && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    Es el único administrador activo; no se puede cambiar a barista.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest/80 mb-1.5">
                  Estado de la cuenta
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditIsActive(true)}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      editIsActive
                        ? 'bg-forest text-cream border-forest'
                        : 'bg-white text-forest/70 border-cream-dark hover:bg-forest/5'
                    }`}
                  >
                    Activo
                  </button>
                  <button
                    type="button"
                    disabled={editingIsLastActiveAdmin}
                    onClick={() => setEditIsActive(false)}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      !editIsActive
                        ? 'bg-red-700 text-white border-red-700'
                        : 'bg-white text-forest/70 border-cream-dark hover:bg-red-50'
                    }`}
                  >
                    Desactivado
                  </button>
                </div>
                {editingIsLastActiveAdmin && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    No se puede desactivar al último administrador activo.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditingUser(null)}
                  disabled={isSavingEdit}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="gold"
                  disabled={
                    isSavingEdit ||
                    (editUsername.trim().toLowerCase() === editingUser.username &&
                      editPassword.length === 0 &&
                      editRole === editingUser.role &&
                      editIsActive === editingUser.isActive)
                  }
                >
                  {isSavingEdit ? 'Guardando...' : 'Guardar Cambios'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
