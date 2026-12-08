/**
 * BALÚ CALMA - SISTEMA DE TELEMEDICINA PEDIÁTRICA & CONTROL DE ACCESO
 * Roles: Niño (Acceso exclusivo a Balú y QR) y Médico (Monitoreo de Biomarcadores y Concatenación)
 */

// ============================================================================
// 🧸 CONFIGURACIÓN DE LA VOZ: PERFIL "KODA (TIERRA DE OSOS)"
// ============================================================================
const CONFIG_VOZ_INFANTIL = {
  personaje: "Koda (Tierra de Osos)",
  vocesPreferidas: ["Paulina", "Mia", "Sabina", "Dalia", "Raul", "Google español", "Microsoft"],
  tono: 1.48,          // 1.48 = Tono agudo, jovial e infantil de osito cachorro (estilo Koda)
  velocidad: 1.02,     // 1.02 = Ritmo enérgico, alegre y espontáneo
  idioma: 'es-MX',

  // Mapeo para reproducir audios MP3 clonados (ElevenLabs / Kits.ai / RVC)
  audiosKoda: {
    saludo: 'audios/koda_saludo.mp3',
    inflado: 'audios/koda_inflado.mp3',
    desinflado: 'audios/koda_desinflado.mp3',
    felicitacion: 'audios/koda_desinflado.mp3',
    tranquilo: 'audios/koda_tranquilo.mp3',
    chat_info: 'audios/koda_chat_info.mp3',
    foto_perfil: 'audios/Koda_foto_perfil.mp3',
    cita: 'audios/Koda_cita.mp3',
    nuevo_mensaje: 'audios/Koda_nuevo_mensaje.mp3',
    azul: 'audios/Koda_azul.mp3',
    juguemos: 'audios/koda_juguemos.mp3',
    juguetemascota: 'audios/Koda_juguetemascota.mp3',
    olor: 'audios/Koda_olor.mp3',
    sonidos: 'audios/Koda_sonidos.mp3',
    tocar: 'audios/Koda_tocar.mp3',
    detalles: 'audios/Koda_detalles.mp3'
  }
};

// ============================================================================
// BASE DE DATOS LOCAL Y GESTIÓN DE CONTROL DE ACCESO (LOCALSTORAGE)
// ============================================================================
const DB = {
  KEYS: {
    USERS: 'balu_users',
    SESSIONS: 'balu_sessions',
    CURRENT_USER: 'balu_current_user',
    DOCTOR_LINKS: 'balu_doctor_links',
    CLINICAL_NOTES: 'balu_clinical_notes',
    APPOINTMENTS: 'balu_appointments',
    POST_ITS: 'balu_post_its',
    CHAT_MESSAGES: 'balu_chat_messages',
  },

  async init() {
    // 1. Blindar almacenamiento del navegador como persistente (evita que el navegador limpie datos en baja memoria)
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().then(granted => {
        if (granted) console.log("💾 Almacenamiento local blindado como PERSISTENTE.");
      }).catch(() => {});
    }

    // 2. Intentar cargar desde el archivo físico datos_clinicos.json del servidor local
    try {
      const resp = await fetch('/api/load-database');
      if (resp.ok) {
        const diskData = await resp.json();
        if (diskData && diskData.users && Array.isArray(diskData.users) && diskData.users.length > 0) {
          localStorage.setItem(this.KEYS.USERS, JSON.stringify(diskData.users));
          if (diskData.sessions) localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(diskData.sessions));
          if (diskData.links) localStorage.setItem(this.KEYS.DOCTOR_LINKS, JSON.stringify(diskData.links));
          if (diskData.notes) localStorage.setItem(this.KEYS.CLINICAL_NOTES, JSON.stringify(diskData.notes));
          if (diskData.appointments) localStorage.setItem(this.KEYS.APPOINTMENTS, JSON.stringify(diskData.appointments));
          if (diskData.postIts) localStorage.setItem(this.KEYS.POST_ITS, JSON.stringify(diskData.postIts));
          if (diskData.chatMessages) localStorage.setItem(this.KEYS.CHAT_MESSAGES, JSON.stringify(diskData.chatMessages));
          console.log("💾 Base de datos sincronizada desde disco:", diskData.users.length, "usuarios.");
        }
      }
    } catch (e) {}

    // 3. Purga completa de cuentas demo anteriores (Mateo García, Sofía Morales, Carlos García, dr.garcia)
    const DEMO_PURGE_FLAG = 'balu_demo_accounts_purged_v3';
    if (!localStorage.getItem(DEMO_PURGE_FLAG)) {
      const demoUserIds = ['child_1', 'child_2', 'parent_1', 'doc_1'];
      const demoCodes = ['BALU-8421', 'BALU-5190'];
      const demoUsernames = ['dr.garcia'];

      const currentUsers = this.getUsers();
      const filteredUsers = currentUsers.filter(u => 
        !demoUserIds.includes(u.id) && 
        !demoCodes.includes(u.pairingCode) && 
        !demoUsernames.includes(u.username)
      );
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(filteredUsers));

      const links = JSON.parse(localStorage.getItem(this.KEYS.DOCTOR_LINKS) || '{}');
      delete links['dr.garcia'];
      localStorage.setItem(this.KEYS.DOCTOR_LINKS, JSON.stringify(links));

      const sessions = JSON.parse(localStorage.getItem(this.KEYS.SESSIONS) || '{}');
      delete sessions['child_1'];
      delete sessions['child_2'];
      localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(sessions));

      const notes = JSON.parse(localStorage.getItem(this.KEYS.CLINICAL_NOTES) || '{}');
      delete notes['child_1'];
      delete notes['child_2'];
      localStorage.setItem(this.KEYS.CLINICAL_NOTES, JSON.stringify(notes));

      const appts = this.getAppointments();
      delete appts['child_1'];
      delete appts['child_2'];
      delete appts['BALU-8421'];
      delete appts['BALU-5190'];
      localStorage.setItem(this.KEYS.APPOINTMENTS, JSON.stringify(appts));

      const postIts = this.getPostIts();
      delete postIts['child_1'];
      delete postIts['child_2'];
      localStorage.setItem(this.KEYS.POST_ITS, JSON.stringify(postIts));

      const chats = JSON.parse(localStorage.getItem(this.KEYS.CHAT_MESSAGES) || '{}');
      delete chats['child_1'];
      delete chats['child_2'];
      localStorage.setItem(this.KEYS.CHAT_MESSAGES, JSON.stringify(chats));

      // Si el usuario activo era una cuenta demo, cerrar sesión
      const activeUser = this.getCurrentUser();
      if (activeUser && (demoUserIds.includes(activeUser.id) || demoUsernames.includes(activeUser.username))) {
        this.setCurrentUser(null);
      }

      localStorage.setItem(DEMO_PURGE_FLAG, 'true');
      this.syncToDisk();
    }

    // 4. Inicializar estructuras vacías si no existen
    if (!localStorage.getItem(this.KEYS.USERS)) {
      localStorage.setItem(this.KEYS.USERS, JSON.stringify([]));
    }
    if (!localStorage.getItem(this.KEYS.DOCTOR_LINKS)) {
      localStorage.setItem(this.KEYS.DOCTOR_LINKS, JSON.stringify({}));
    }
    if (!localStorage.getItem(this.KEYS.SESSIONS)) {
      localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify({}));
    }
    if (!localStorage.getItem(this.KEYS.CLINICAL_NOTES)) {
      localStorage.setItem(this.KEYS.CLINICAL_NOTES, JSON.stringify({}));
    }
    if (!localStorage.getItem(this.KEYS.APPOINTMENTS)) {
      localStorage.setItem(this.KEYS.APPOINTMENTS, JSON.stringify({}));
    }
    if (!localStorage.getItem(this.KEYS.POST_ITS)) {
      localStorage.setItem(this.KEYS.POST_ITS, JSON.stringify({}));
    }
    if (!localStorage.getItem(this.KEYS.CHAT_MESSAGES)) {
      localStorage.setItem(this.KEYS.CHAT_MESSAGES, JSON.stringify({}));
    }
  },

  generateMockSession(targetRPM, durationSeconds, status, notes = '') {
    const sr = 16000;
    const fResp = targetRPM / 60;
    const numEnvelopePoints = 120;
    const times = [];
    const rmsSmooth = [];
    const peakIndices = [];

    for (let i = 0; i < numEnvelopePoints; i++) {
      const t = (i / numEnvelopePoints) * durationSeconds;
      times.push(t);
      const env = Math.pow((1 + Math.sin(2 * Math.PI * fResp * t - Math.PI / 2)) / 2, 2.2) * 0.45 + 0.05;
      rmsSmooth.push(env);
    }

    // Picos aproximados
    const step = numEnvelopePoints / (durationSeconds * fResp);
    for (let p = step / 2; p < numEnvelopePoints; p += step) {
      peakIndices.push(Math.floor(p));
    }

    return {
      id: 'sess_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      timestamp: new Date().toLocaleString(),
      dateShort: new Date().toLocaleDateString(),
      rpm: targetRPM,
      hz: +(targetRPM / 60).toFixed(2),
      status,
      duration: durationSeconds,
      times,
      rmsSmooth,
      peakIndices,
      notes
    };
  },

  getUsers() {
    return JSON.parse(localStorage.getItem(this.KEYS.USERS) || '[]');
  },

  getCurrentUser() {
    return JSON.parse(localStorage.getItem(this.KEYS.CURRENT_USER) || 'null');
  },

  setCurrentUser(user) {
    if (user) {
      localStorage.setItem(this.KEYS.CURRENT_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(this.KEYS.CURRENT_USER);
    }
  },

  registerChild(name, birthDate, parentPhone, password) {
    const users = this.getUsers();
    const existing = users.find(u => u.role === 'child' && u.name.toLowerCase() === name.trim().toLowerCase());
    if (existing) {
      return { success: false, error: 'Ya existe una cuenta con este nombre. Si ya te registraste antes, selecciona "Iniciar Sesión".' };
    }

    const calculatedAge = calculateAgeFromBirthDate(birthDate) || 8;
    const newChild = {
      id: 'child_' + Date.now(),
      role: 'child',
      name: name.trim(),
      birthDate: birthDate || '',
      age: calculatedAge,
      parentPhone: parentPhone ? parentPhone.trim() : '',
      password: password ? password.trim() : '1234',
      pairingCode: 'BALU-' + Math.floor(1000 + Math.random() * 9000),
      acceptedTerms: true,
      registeredAt: new Date().toLocaleDateString(),
      nickname: '',
      avatar: 'bear',
      hasCompletedOnboarding: false
    };

    users.push(newChild);
    localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
    this.syncToDisk();
    return { success: true, child: newChild };
  },

  registerParent({ fullName, relationship, phone, address, email, password }) {
    const users = this.getUsers();
    const cleanFullName = (fullName || '').trim();
    const cleanPhone = (phone || '').trim();
    const cleanPhoneDigits = cleanPhone.replace(/[-\s]/g, '');
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanFullName) {
      return { success: false, error: 'Por favor ingresa tu nombre completo.' };
    }
    if (!cleanPhoneDigits) {
      return { success: false, error: 'Por favor ingresa tu número de teléfono celular.' };
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, error: 'Por favor ingresa un correo electrónico válido.' };
    }

    // Verificar si ya existe una cuenta con este correo, teléfono o nombre
    const existing = users.find(u =>
      (u.role === 'parent' || u.role === 'doctor') && (
        (cleanEmail && u.email && u.email.toLowerCase() === cleanEmail) ||
        (cleanPhoneDigits && u.phone && u.phone.replace(/[-\s]/g, '') === cleanPhoneDigits) ||
        (cleanFullName && u.fullName && u.fullName.toLowerCase() === cleanFullName.toLowerCase())
      )
    );

    if (existing) {
      return { success: false, error: 'Ya existe una cuenta con este correo o teléfono. Por favor selecciona "Acceso Papás" o recupera tu contraseña.' };
    }

    const newParent = {
      id: 'parent_' + Date.now(),
      role: 'parent',
      fullName: cleanFullName,
      name: cleanFullName,
      relationship: relationship || 'Tutor',
      phone: cleanPhone,
      email: cleanEmail,
      address: (address || '').trim(),
      password: (password || '1234').trim(),
      acceptedTerms: true,
      childrenIds: [],
      registeredAt: new Date().toLocaleDateString()
    };

    users.push(newParent);
    localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
    this.setCurrentUser(newParent);
    this.syncToDisk();
    return { success: true, parent: newParent };
  },

  registerChildByParent({ parentId, childName, childBirthDate, childPassword, parentName, parentPhone, parentPassword }) {
    const users = this.getUsers();
    const cleanChildName = (childName || '').trim();
    if (!cleanChildName) {
      return { success: false, error: 'Por favor escribe el nombre completo del niño(a).' };
    }

    const existingChild = users.find(u => u.role === 'child' && u.name.toLowerCase() === cleanChildName.toLowerCase());
    if (existingChild) {
      return { success: false, error: `Ya existe una cuenta registrada con el nombre "${cleanChildName}".` };
    }

    // Identificar el tutor activo o buscar por ID/teléfono
    let parent = null;
    if (parentId) {
      parent = users.find(u => u.role === 'parent' && (u.id === parentId || u.phone === parentId));
    }
    if (!parent) {
      const current = this.getCurrentUser();
      if (current && current.role === 'parent') {
        parent = users.find(u => u.id === current.id) || current;
      }
    }
    if (!parent && parentPhone) {
      const cleanP = parentPhone.replace(/[-\s]/g, '');
      parent = users.find(u => u.role === 'parent' && u.phone && u.phone.replace(/[-\s]/g, '') === cleanP);
    }

    if (!parent) {
      return { success: false, error: 'El padre, madre o tutor debe registrarse primero antes de registrar al niño.' };
    }

    const calculatedAge = calculateAgeFromBirthDate(childBirthDate) || 8;
    const newChild = {
      id: 'child_' + Date.now(),
      role: 'child',
      name: cleanChildName,
      birthDate: childBirthDate || '',
      age: calculatedAge,
      parentPhone: parent.phone || '',
      parentEmail: (parent.email || '').toLowerCase(),
      parentName: parent.fullName || parent.name,
      parentRelationship: parent.relationship || 'Tutor',
      address: parent.address || '',
      password: (childPassword || '1234').trim(),
      pairingCode: 'BALU-' + Math.floor(1000 + Math.random() * 9000),
      acceptedTerms: true,
      registeredAt: new Date().toLocaleDateString(),
      nickname: '',
      avatar: 'bear',
      hasCompletedOnboarding: false
    };

    users.push(newChild);
    if (!parent.childrenIds) parent.childrenIds = [];
    if (!parent.childrenIds.includes(newChild.id)) {
      parent.childrenIds.push(newChild.id);
    }

    localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
    this.syncToDisk();
    return { success: true, parent, child: newChild };
  },

  loginParent(phoneOrNameOrEmail, password) {
    const users = this.getUsers();
    const cleanInput = (phoneOrNameOrEmail || '').trim().toLowerCase();
    const cleanPhone = cleanInput.replace(/[-\s]/g, '');
    const cleanPass = (password || '').trim();

    const parent = users.find(u => {
      if (u.role !== 'parent') return false;
      const uPhone = (u.phone || '').replace(/[-\s]/g, '').toLowerCase();
      const uEmail = (u.email || '').trim().toLowerCase();
      const uName = (u.name || '').trim().toLowerCase();
      const uFull = (u.fullName || '').trim().toLowerCase();
      const matchIdentity = (cleanPhone && uPhone.includes(cleanPhone)) ||
                            (cleanInput && uEmail === cleanInput) ||
                            (cleanInput && (uName.includes(cleanInput) || uFull.includes(cleanInput)));
      const matchPass = !cleanPass || u.password === cleanPass;
      return matchIdentity && matchPass;
    });

    if (parent) {
      this.setCurrentUser(parent);
      return { success: true, parent };
    }
    return { success: false, error: 'Teléfono, correo, nombre o contraseña incorrectos. Verifica tus datos de tutor.' };
  },

  recoverParentAccount(emailOrPhone) {
    const users = this.getUsers();
    const cleanInput = (emailOrPhone || '').trim().toLowerCase();
    const cleanPhone = cleanInput.replace(/[-\s]/g, '');

    const parent = users.find(u => {
      if (u.role !== 'parent') return false;
      const uEmail = (u.email || '').trim().toLowerCase();
      const uPhone = (u.phone || '').replace(/[-\s]/g, '').toLowerCase();
      return (cleanInput && uEmail === cleanInput) || (cleanPhone && uPhone === cleanPhone);
    });

    return parent || null;
  },

  getChildrenForParent(parentIdentifier) {
    const users = this.getUsers();
    let parent = null;
    if (typeof parentIdentifier === 'object' && parentIdentifier) {
      parent = parentIdentifier;
    } else if (typeof parentIdentifier === 'string') {
      parent = users.find(u => u.role === 'parent' && (u.id === parentIdentifier || u.phone === parentIdentifier));
    }

    const cleanPhone = parent && parent.phone ? parent.phone.replace(/[-\s]/g, '').toLowerCase() : '';
    const childIds = parent && Array.isArray(parent.childrenIds) ? parent.childrenIds : [];

    return users.filter(u => {
      if (u.role !== 'child') return false;
      if (childIds.includes(u.id)) return true;
      if (cleanPhone && u.parentPhone && u.parentPhone.replace(/[-\s]/g, '').toLowerCase() === cleanPhone) return true;
      return false;
    });
  },

  updateChildOnboarding(childId, nickname, avatarOrPhoto, companionAvatar) {
    const users = this.getUsers();
    const child = users.find(u => u.id === childId);
    if (child) {
      const chosenPhoto = (avatarOrPhoto && avatarOrPhoto !== 'bear') ? avatarOrPhoto : '1.png';
      child.nickname = (nickname || '').trim() || child.name;
      child.avatar = chosenPhoto;
      child.profilePhoto = chosenPhoto;
      child.companionAvatar = companionAvatar || child.companionAvatar || 'bear';
      child.hasCompletedOnboarding = true;
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
      this.setCurrentUser(child);
      this.syncToDisk();
      return child;
    }
    return null;
  },

  updateChildProfilePhoto(childId, photoName) {
    const users = this.getUsers();
    const child = users.find(u => u.id === childId);
    if (child) {
      const chosenPhoto = photoName || '1.png';
      child.avatar = chosenPhoto;
      child.profilePhoto = chosenPhoto;
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
      this.setCurrentUser(child);
      this.syncToDisk();
      return child;
    }
    return null;
  },

  updateChildCompanionAvatar(childId, companionId) {
    const users = this.getUsers();
    const child = users.find(u => u.id === childId);
    if (child) {
      child.companionAvatar = companionId || 'bear';
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
      this.setCurrentUser(child);
      this.syncToDisk();
      return child;
    }
    return null;
  },

  loginChild(name, password) {
    const users = this.getUsers();
    const cleanName = (name || '').trim().toLowerCase();
    const cleanPass = (password || '').trim();
    const child = users.find(u => {
      if (u.role !== 'child') return false;
      const uName = (u.name || '').trim().toLowerCase();
      const uNick = (u.nickname || '').trim().toLowerCase();
      const matchName = uName === cleanName || uNick === cleanName ||
                        uName.startsWith(cleanName) || cleanName.startsWith(uName);
      const matchPass = !cleanPass || u.password === cleanPass;
      return matchName && matchPass;
    });
    if (child) {
      this.setCurrentUser(child);
      return { success: true, child };
    }
    return { success: false, error: 'Nombre o contraseña incorrectos. Revisa tus datos o pulsa "Registrar Niño".' };
  },

  loginDoctor(usernameOrEmail, password) {
    const users = this.getUsers();
    const clean = (usernameOrEmail || '').trim().toLowerCase();
    const cleanPass = (password || '').trim();
    const doc = users.find(u =>
      u.role === 'doctor' &&
      ((u.username && u.username.toLowerCase() === clean) || (u.email && u.email.toLowerCase() === clean)) &&
      u.password === cleanPass
    );
    if (doc) {
      this.setCurrentUser(doc);
      return doc;
    }
    return null;
  },

  registerDoctor(name, cedula, hospital, username, email, password) {
    const users = this.getUsers();
    const cleanUsername = (username || '').trim().toLowerCase();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, error: 'Por favor ingresa un correo electrónico institucional o profesional válido.' };
    }

    const existingUser = users.find(u => u.username && u.username.toLowerCase() === cleanUsername);
    if (existingUser) {
      return { success: false, error: 'Ese nombre de usuario ya está registrado. Por favor elige otro.' };
    }

    const existingEmail = users.find(u => (u.email && u.email.toLowerCase() === cleanEmail) || (u.username && u.username.toLowerCase() === cleanEmail));
    if (existingEmail) {
      return { success: false, error: 'Ese correo electrónico ya está registrado con otra cuenta médica o de tutor.' };
    }

    const newDoctor = {
      id: 'doc_' + Date.now(),
      role: 'doctor',
      name: name.trim(),
      cedula: cedula.trim(),
      hospital: hospital.trim(),
      username: username.trim(),
      email: cleanEmail,
      password: password.trim(),
      registeredAt: new Date().toLocaleDateString(),
      acceptedTerms: true
    };

    users.push(newDoctor);
    localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));

    const links = JSON.parse(localStorage.getItem(this.KEYS.DOCTOR_LINKS) || '{}');
    links[newDoctor.username] = [];
    localStorage.setItem(this.KEYS.DOCTOR_LINKS, JSON.stringify(links));

    this.setCurrentUser(newDoctor);
    this.syncToDisk();
    return { success: true, doctor: newDoctor };
  },

  recoverChildAccount(name, emailOrPhoneOrCode) {
    const users = this.getUsers();
    const cleanName = (name || '').trim().toLowerCase();
    const cleanInput = (emailOrPhoneOrCode || '').trim().toLowerCase();
    const cleanDigits = cleanInput.replace(/[-\s]/g, '');
    const cleanCode = cleanInput.toUpperCase();

    const child = users.find(u => {
      if (u.role !== 'child') return false;
      const childName = (u.name || '').trim().toLowerCase();
      const childNick = (u.nickname || '').trim().toLowerCase();
      const nameMatch = childName === cleanName || childNick === cleanName ||
                        childName.includes(cleanName) || cleanName.includes(childName);
      if (!nameMatch) return false;

      // 1. Coincidencia directa con parentEmail del niño
      if (u.parentEmail && cleanInput && u.parentEmail.toLowerCase() === cleanInput) return true;

      // 2. Coincidencia directa con teléfono del tutor registrado en el niño
      const parentPhoneClean = (u.parentPhone || '').replace(/[-\s]/g, '').toLowerCase();
      if (cleanDigits && parentPhoneClean && (parentPhoneClean === cleanDigits || parentPhoneClean.includes(cleanDigits))) return true;

      // 3. Coincidencia con clave única BALU-XXXX
      const pairingCodeUpper = (u.pairingCode || '').trim().toUpperCase();
      if (cleanCode && pairingCodeUpper === cleanCode) return true;

      // 4. Buscar el objeto del tutor asociado en la lista de usuarios y comparar correo o teléfono
      const parentUser = users.find(p => p.role === 'parent' && (
        (p.childrenIds && p.childrenIds.includes(u.id)) ||
        (p.phone && u.parentPhone && p.phone.replace(/[-\s]/g, '') === u.parentPhone.replace(/[-\s]/g, ''))
      ));
      if (parentUser) {
        if (parentUser.email && parentUser.email.toLowerCase() === cleanInput) return true;
        if (parentUser.phone && cleanDigits && parentUser.phone.replace(/[-\s]/g, '') === cleanDigits) return true;
      }

      return false;
    });

    if (child) {
      // Si el niño no tenía parentEmail explícito, resolverlo desde el tutor en BD
      if (!child.parentEmail) {
        const parentUser = users.find(p => p.role === 'parent' && (
          (p.childrenIds && p.childrenIds.includes(child.id)) ||
          (p.phone && child.parentPhone && p.phone.replace(/[-\s]/g, '') === child.parentPhone.replace(/[-\s]/g, ''))
        ));
        if (parentUser && parentUser.email) {
          child.parentEmail = parentUser.email;
        }
      }
    }

    return child || null;
  },

  recoverDoctorAccount(emailOrUsername, cedulaOrName) {
    const users = this.getUsers();
    const cleanUser = (emailOrUsername || '').trim().toLowerCase();
    const cleanVal = (cedulaOrName || '').trim().toLowerCase();
    const cleanCedula = cleanVal.replace(/[-\s]/g, '');

    const doc = users.find(u => {
      if (u.role !== 'doctor') return false;
      const docUser = (u.username || '').trim().toLowerCase();
      const docEmail = (u.email || '').trim().toLowerCase();
      const userMatch = (docUser && docUser === cleanUser) || (docEmail && docEmail === cleanUser);
      if (!userMatch) return false;

      const docCedula = (u.cedula || '').trim().replace(/[-\s]/g, '').toLowerCase();
      const docName = (u.name || '').trim().toLowerCase();

      const cedulaMatch = cleanCedula && (docCedula === cleanCedula || docCedula.includes(cleanCedula));
      const nameMatch = cleanVal && docName.includes(cleanVal);

      return cedulaMatch || nameMatch || !cleanVal || !u.cedula;
    });

    return doc || null;
  },

  updateUserPassword(userId, newPassword) {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx !== -1) {
      users[idx].password = newPassword.trim();
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(users));
      this.syncToDisk();
      return users[idx];
    }
    return null;
  },

  getDoctorPatientIds(doctorUsername) {
    if (!doctorUsername) return [];
    const links = JSON.parse(localStorage.getItem(this.KEYS.DOCTOR_LINKS) || '{}');
    return links[doctorUsername] || [];
  },

  async linkChildToDoctor(doctorUsername, pairingCode, fallbackName = null, fallbackAge = null) {
    const code = (pairingCode || '').trim().toUpperCase();
    let users = this.getUsers();
    let child = users.find(u => u.role === 'child' && u.pairingCode && u.pairingCode.toUpperCase() === code);

    // 1. Si no está en memoria local, buscar en el archivo central del servidor (datos_clinicos.json)
    if (!child) {
      try {
        const resp = await fetch('/api/load-database');
        if (resp.ok) {
          const diskData = await resp.json();
          if (diskData && diskData.users && Array.isArray(diskData.users)) {
            localStorage.setItem(this.KEYS.USERS, JSON.stringify(diskData.users));
            if (diskData.sessions) localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(diskData.sessions));
            if (diskData.notes) localStorage.setItem(this.KEYS.CLINICAL_NOTES, JSON.stringify(diskData.notes));
            users = diskData.users;
            child = users.find(u => u.role === 'child' && u.pairingCode && u.pairingCode.toUpperCase() === code);
          }
        }
      } catch (e) {}
    }

    // Validación 1: Verificar que el paciente esté dentro de la aplicación
    if (!child) {
      return {
        success: false,
        error: `Usuario no encontrado. La clave "${code}" no está registrada dentro de la aplicación.`
      };
    }

    // Validación 2: Verificar que la edad sea un valor real pediátrico y coincida con el expediente
    const ageNum = parseInt(fallbackAge, 10);
    if (isNaN(ageNum) || ageNum <= 0 || ageNum > 17) {
      return {
        success: false,
        error: `Usuario no encontrado. La edad ingresada (${fallbackAge}) no es una edad pediátrica real.`
      };
    }

    const realAge = child.age || calculateAgeFromBirthDate(child.birthDate);
    if (realAge && Math.abs(realAge - ageNum) > 0) {
      return {
        success: false,
        error: `Usuario no encontrado. La edad ingresada (${ageNum} años) no coincide con el expediente de ${child.name} (${realAge} años).`
      };
    }

    const links = JSON.parse(localStorage.getItem(this.KEYS.DOCTOR_LINKS) || '{}');
    if (!links[doctorUsername]) links[doctorUsername] = [];

    if (!links[doctorUsername].includes(child.id)) {
      links[doctorUsername].push(child.id);
      localStorage.setItem(this.KEYS.DOCTOR_LINKS, JSON.stringify(links));
    }
    this.syncToDisk();
    return { success: true, child };
  },

  getSessions(childId) {
    const all = JSON.parse(localStorage.getItem(this.KEYS.SESSIONS) || '{}');
    return all[childId] || [];
  },

  saveSession(childId, sessionData) {
    const all = JSON.parse(localStorage.getItem(this.KEYS.SESSIONS) || '{}');
    if (!all[childId]) all[childId] = [];
    all[childId].unshift(sessionData); // Primero la más reciente
    localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(all));
    this.syncToDisk();
  },

  getNotes(childId) {
    const notes = JSON.parse(localStorage.getItem(this.KEYS.CLINICAL_NOTES) || '{}');
    return notes[childId] || '';
  },

  saveNotes(childId, text) {
    const notes = JSON.parse(localStorage.getItem(this.KEYS.CLINICAL_NOTES) || '{}');
    notes[childId] = text;
    localStorage.setItem(this.KEYS.CLINICAL_NOTES, JSON.stringify(notes));
    this.syncToDisk();
  },

  syncToDisk() {
    try {
      const payload = {
        app: 'Balu Calma',
        savedAt: new Date().toISOString(),
        users: this.getUsers(),
        sessions: JSON.parse(localStorage.getItem(this.KEYS.SESSIONS) || '{}'),
        links: JSON.parse(localStorage.getItem(this.KEYS.DOCTOR_LINKS) || '{}'),
        notes: JSON.parse(localStorage.getItem(this.KEYS.CLINICAL_NOTES) || '{}'),
        appointments: this.getAppointments(),
        postIts: this.getPostIts(),
        chatMessages: JSON.parse(localStorage.getItem(this.KEYS.CHAT_MESSAGES) || '{}')
      };
      fetch('/api/save-database', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(r => {
        if (r.ok) console.log("💾 Base de datos respaldada en archivo de disco datos_clinicos.json");
      }).catch(() => {});
    } catch (e) {}
  },

  exportBackup() {
    const payload = {
      app: 'Balu Calma',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      users: this.getUsers(),
      sessions: JSON.parse(localStorage.getItem(this.KEYS.SESSIONS) || '{}'),
      links: JSON.parse(localStorage.getItem(this.KEYS.DOCTOR_LINKS) || '{}'),
      notes: JSON.parse(localStorage.getItem(this.KEYS.CLINICAL_NOTES) || '{}'),
      appointments: this.getAppointments(),
      postIts: this.getPostIts(),
      chatMessages: JSON.parse(localStorage.getItem(this.KEYS.CHAT_MESSAGES) || '{}')
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStr = new Date().toISOString().slice(0, 10);
    a.download = `Respaldo_Balu_Calma_${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  importBackup(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (!data.users || !Array.isArray(data.users)) {
        throw new Error("El archivo no tiene un formato válido de respaldo de Balú Calma.");
      }
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(data.users));
      if (data.sessions) localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(data.sessions));
      if (data.links) localStorage.setItem(this.KEYS.DOCTOR_LINKS, JSON.stringify(data.links));
      if (data.notes) localStorage.setItem(this.KEYS.CLINICAL_NOTES, JSON.stringify(data.notes));
      if (data.appointments) localStorage.setItem(this.KEYS.APPOINTMENTS, JSON.stringify(data.appointments));
      if (data.postIts) localStorage.setItem(this.KEYS.POST_ITS, JSON.stringify(data.postIts));
      if (data.chatMessages) localStorage.setItem(this.KEYS.CHAT_MESSAGES, JSON.stringify(data.chatMessages));
      this.syncToDisk();
      return { success: true, count: data.users.length };
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  getAppointments() {
    try {
      return JSON.parse(localStorage.getItem(this.KEYS.APPOINTMENTS) || '{}');
    } catch (e) {
      return {};
    }
  },

  getAppointment(childIdentifier) {
    if (!childIdentifier) {
      if (state.currentUser && state.currentUser.role === 'child') {
        childIdentifier = state.currentUser;
      } else {
        return null;
      }
    }

    const all = this.getAppointments();
    let id = null;
    let code = null;
    let name = null;

    if (typeof childIdentifier === 'object' && childIdentifier !== null) {
      id = childIdentifier.id;
      code = childIdentifier.pairingCode;
      name = childIdentifier.name;
    } else if (typeof childIdentifier === 'string') {
      const clean = childIdentifier.trim();
      id = clean;
      if (clean.toUpperCase().startsWith('BALU-')) {
        code = clean.toUpperCase();
      } else {
        name = clean;
      }
    }

    // Si tenemos id, code o name, buscar en users para enriquecer las llaves de búsqueda
    const users = this.getUsers();
    const child = users.find(u =>
      (id && u.id === id) ||
      (code && u.pairingCode && u.pairingCode.toUpperCase() === code.toUpperCase()) ||
      (name && u.name && u.name.toLowerCase() === name.toLowerCase()) ||
      (name && u.nickname && u.nickname.toLowerCase() === name.toLowerCase())
    );

    if (child) {
      id = child.id || id;
      code = child.pairingCode || code;
      name = child.name || name;
    }

    // 1. Búsqueda directa por ID
    if (id && all[id]) return all[id];

    // 2. Búsqueda directa por Clave Única (Pairing Code)
    if (code && all[code]) return all[code];
    if (code && all[code.toUpperCase()]) return all[code.toUpperCase()];

    // 3. Búsqueda escaneando los objetos de citas guardadas
    const appts = Object.values(all);
    const found = appts.find(a => {
      if (!a) return false;
      if (id && (a.childId === id || a.id === id)) return true;
      if (code && a.pairingCode && a.pairingCode.toUpperCase() === code.toUpperCase()) return true;
      if (name && a.childName && a.childName.toLowerCase() === name.toLowerCase()) return true;
      if (name && a.name && a.name.toLowerCase() === name.toLowerCase()) return true;
      return false;
    });

    return found || null;
  },

  saveAppointment(childIdentifier, apptData) {
    const all = this.getAppointments();
    let id = null;
    let code = null;
    let name = null;

    if (typeof childIdentifier === 'object' && childIdentifier !== null) {
      id = childIdentifier.id;
      code = childIdentifier.pairingCode;
      name = childIdentifier.name;
    } else if (typeof childIdentifier === 'string') {
      const clean = childIdentifier.trim();
      id = clean;
      if (clean.toUpperCase().startsWith('BALU-')) {
        code = clean.toUpperCase();
      } else {
        name = clean;
      }
    }

    const users = this.getUsers();
    const child = users.find(u =>
      (id && u.id === id) ||
      (code && u.pairingCode && u.pairingCode.toUpperCase() === code.toUpperCase()) ||
      (name && u.name && u.name.toLowerCase() === name.toLowerCase())
    );

    if (child) {
      id = child.id || id;
      code = child.pairingCode || code;
      name = child.name || name;
    }

    const enriched = {
      ...apptData,
      childId: id,
      pairingCode: code || (id && id.startsWith('BALU') ? id : ''),
      childName: name || (child ? child.name : ''),
      updatedAt: new Date().toISOString()
    };

    if (id) all[id] = enriched;
    if (code) all[code.toUpperCase()] = enriched;

    localStorage.setItem(this.KEYS.APPOINTMENTS, JSON.stringify(all));
    this.syncToDisk();
    return enriched;
  },

  cancelAppointment(childIdentifier) {
    const all = this.getAppointments();
    const appt = this.getAppointment(childIdentifier);
    if (appt) {
      if (appt.childId && all[appt.childId]) delete all[appt.childId];
      if (appt.pairingCode && all[appt.pairingCode]) delete all[appt.pairingCode];
      if (appt.pairingCode && all[appt.pairingCode.toUpperCase()]) delete all[appt.pairingCode.toUpperCase()];
    }
    if (typeof childIdentifier === 'string' && all[childIdentifier]) {
      delete all[childIdentifier];
    }
    localStorage.setItem(this.KEYS.APPOINTMENTS, JSON.stringify(all));
    this.syncToDisk();
  },

  getPostIts() {
    try {
      return JSON.parse(localStorage.getItem(this.KEYS.POST_ITS) || '{}');
    } catch (e) {
      return {};
    }
  },

  getPostIt(childIdentifier) {
    if (!childIdentifier) {
      if (state.currentUser && state.currentUser.role === 'child') {
        childIdentifier = state.currentUser;
      } else {
        return null;
      }
    }
    const all = this.getPostIts();
    let id = null;
    let code = null;
    let name = null;

    if (typeof childIdentifier === 'object' && childIdentifier !== null) {
      id = childIdentifier.id;
      code = childIdentifier.pairingCode;
      name = childIdentifier.name;
    } else if (typeof childIdentifier === 'string') {
      const clean = childIdentifier.trim();
      id = clean;
      if (clean.toUpperCase().startsWith('BALU-')) {
        code = clean.toUpperCase();
      } else {
        name = clean;
      }
    }

    const users = this.getUsers();
    const child = users.find(u =>
      (id && u.id === id) ||
      (code && u.pairingCode && u.pairingCode.toUpperCase() === code.toUpperCase()) ||
      (name && u.name && u.name.toLowerCase() === name.toLowerCase()) ||
      (name && u.nickname && u.nickname.toLowerCase() === name.toLowerCase())
    );

    if (child) {
      id = child.id || id;
      code = child.pairingCode || code;
    }

    if (id && all[id]) return all[id];
    if (code && all[code]) return all[code];
    if (code && all[code.toUpperCase()]) return all[code.toUpperCase()];

    const list = Object.values(all);
    const found = list.find(p => p && (
      (id && (p.childId === id || p.id === id)) ||
      (code && p.pairingCode && p.pairingCode.toUpperCase() === code.toUpperCase())
    ));
    return found || null;
  },

  savePostIt(childIdentifier, text, authorName = 'Papá o Mamá') {
    const all = this.getPostIts();
    let id = null;
    let code = null;
    let name = null;

    if (typeof childIdentifier === 'object' && childIdentifier !== null) {
      id = childIdentifier.id;
      code = childIdentifier.pairingCode;
      name = childIdentifier.name;
    } else if (typeof childIdentifier === 'string') {
      const clean = childIdentifier.trim();
      id = clean;
      if (clean.toUpperCase().startsWith('BALU-')) {
        code = clean.toUpperCase();
      } else {
        name = clean;
      }
    }

    const users = this.getUsers();
    const child = users.find(u =>
      (id && u.id === id) ||
      (code && u.pairingCode && u.pairingCode.toUpperCase() === code.toUpperCase()) ||
      (name && u.name && u.name.toLowerCase() === name.toLowerCase())
    );

    if (child) {
      id = child.id || id;
      code = child.pairingCode || code;
      name = child.name || name;
    }

    const newPostIt = {
      childId: id,
      pairingCode: code || '',
      childName: name || '',
      text: (text || '').trim(),
      author: authorName || 'Papá o Mamá',
      date: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }),
      timestamp: Date.now()
    };

    if (id) all[id] = newPostIt;
    if (code) all[code.toUpperCase()] = newPostIt;

    localStorage.setItem(this.KEYS.POST_ITS, JSON.stringify(all));
    this.syncToDisk();
    return newPostIt;
  },

  getChatMessages(childIdentifier) {
    try {
      const all = JSON.parse(localStorage.getItem(this.KEYS.CHAT_MESSAGES) || '{}');
      let id = null;
      let code = null;

      if (typeof childIdentifier === 'object' && childIdentifier !== null) {
        id = childIdentifier.id;
        code = childIdentifier.pairingCode;
      } else if (typeof childIdentifier === 'string') {
        const clean = childIdentifier.trim();
        id = clean;
        if (clean.toUpperCase().startsWith('BALU-')) code = clean.toUpperCase();
      }

      const users = this.getUsers();
      const child = users.find(u =>
        (id && u.id === id) ||
        (code && u.pairingCode && u.pairingCode.toUpperCase() === code.toUpperCase())
      );
      if (child) {
        id = child.id || id;
      }

      if (id && all[id]) return all[id];
      if (code && all[code]) return all[code];
      return [];
    } catch (e) {
      return [];
    }
  },

  sendChatMessage(childIdentifier, senderRole, senderName, text) {
    const all = JSON.parse(localStorage.getItem(this.KEYS.CHAT_MESSAGES) || '{}');
    let id = null;
    let code = null;

    if (typeof childIdentifier === 'object' && childIdentifier !== null) {
      id = childIdentifier.id;
      code = childIdentifier.pairingCode;
    } else if (typeof childIdentifier === 'string') {
      const clean = childIdentifier.trim();
      id = clean;
      if (clean.toUpperCase().startsWith('BALU-')) code = clean.toUpperCase();
    }

    const users = this.getUsers();
    const child = users.find(u =>
      (id && u.id === id) ||
      (code && u.pairingCode && u.pairingCode.toUpperCase() === code.toUpperCase())
    );
    if (child) {
      id = child.id || id;
      code = child.pairingCode || code;
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const msg = {
      id: 'msg_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      childId: id,
      senderRole: senderRole || 'child',
      senderName: senderName || 'Usuario',
      text: (text || '').trim(),
      time: timeStr,
      timestamp: Date.now()
    };

    if (id) {
      if (!all[id]) all[id] = [];
      all[id].push(msg);
    }
    if (code && code !== id) {
      if (!all[code]) all[code] = [];
      all[code].push(msg);
    }

    localStorage.setItem(this.KEYS.CHAT_MESSAGES, JSON.stringify(all));
    this.syncToDisk();
    return msg;
  }
};

// ============================================================================
// ESTADO GLOBAL DE LA APLICACIÓN
// ============================================================================
const state = {
  currentUser: null,
  activeChildForDoctor: null,
  isRecording: false,
  audioContext: null,
  mediaStream: null,
  audioSourceNode: null,
  scriptProcessorNode: null,
  pcmChunks: [],
  soundEnabled: true,
  currentGroundingStep: 0,
  groundingDeck: [],
  lastGroundingPromptIndex: -1,
  groundingStepInRound: 0,
  isBreathingActive: false,
  breathingTimeouts: [],
  breathingDelayTimer: null,
  breathingCancelled: false,
  deflateLevel: 100,
  envelopeChart: null,
  waveformChart: null,
  activeUtterance: null,
  speechVoices: [],
  selectedVoice: null,
  lastSpokenText: "",
  pendingAutoGreeting: null,
  speechKeepAliveInterval: null,
  qrCodeInstance: null,
  html5QrCodeScanner: null,
  recoveredChildUser: null,
  recoveredDoctorUser: null,
  pendingOnboardingChild: null,
  activeChatChildId: null,
  activePostItChildId: null,
  activeAudioElement: null,
  pendingEmailVerification: null,
  pendingParentRecovery: null,
  pendingDoctorRecovery: null,
  pendingChildRecovery: null,
  lastAudioKey: 'saludo',
  pendingAudioPlayback: null,
  mouthAnimationInterval: null,
  selectedPhotoInPicker: '1.png',
  selectedCompanionInPicker: 'bear',
};

// CATÁLOGO DE COMPAÑEROS DE JUEGOS ANIMADOS (INSPIRADOS EN avatars/)
const COMPANION_AVATARS = [
  { id: 'bear', name: 'Balú Osito', variantId: 'avatarVariantBear', emoji: '🧸' },
  { id: 'pinguino', name: 'Pipo Pingüino', variantId: 'avatarVariantPinguino', emoji: '🐧' },
  { id: 'puerco', name: 'Pinky Puerquito', variantId: 'avatarVariantPuerco', emoji: '🐷' },
  { id: 'rana', name: 'Reni Ranita', variantId: 'avatarVariantRana', emoji: '🐸' },
  { id: 'vaca', name: 'Mumu Vaquita', variantId: 'avatarVariantVaca', emoji: '🐮' }
];

// CATÁLOGO DE FOTOS DE PERFIL PARA EL NIÑO (perfil/1.png a 10.png)
const PERFIL_PHOTOS = [
  '1.png', '2.png', '3.png', '4.png', '5.png',
  '6.png', '7.png', '8.png', '9.png', '10.png'
];

function getProfilePhotoSource(photoName) {
  if (!photoName || !PERFIL_PHOTOS.includes(photoName)) {
    photoName = '1.png';
  }
  if (window.PERFIL_IMAGES_BASE64 && window.PERFIL_IMAGES_BASE64[photoName]) {
    return window.PERFIL_IMAGES_BASE64[photoName];
  }
  return 'perfil/' + photoName;
}

// PREGUNTAS DEL MÉTODO GROUNDING PEDIÁTRICO
const groundingPrompts = [
  {
    step: 1,
    audioKey: 'azul',
    title: "Vista 👁️ (3 objetos)",
    prompt: "Mira a tu alrededor con atención... ¿Puedes decirme en voz alta 3 cosas que veas de color azul?",
    shortAction: "Menciona 3 cosas que veas"
  },
  {
    step: 2,
    audioKey: 'tocar',
    title: "Tacto ✋ (2 texturas)",
    prompt: "¡Qué bien! Ahora busca algo cerca de ti y tócalo... ¿Cuéntame cómo se siente? Es frío, rasposo o muy suave",
    shortAction: "Cuéntame cómo se siente algo que toques"
  },
  {
    step: 3,
    audioKey: 'sonidos',
    title: "Oído 👂 (Sonidos)",
    prompt: "Escuchemos con atención un momento... ¿Qué ruidos o sonidos puedes escuchar ahora mismo?",
    shortAction: "Dime qué sonidos alcanzas a escuchar"
  },
  {
    step: 4,
    audioKey: 'olor',
    title: "Olfato / Gusto 🌸",
    prompt: "¿Hay algún olor o sabor rico que recuerdes el día de hoy? ¡Cuéntame cuál es!",
    shortAction: "Dime tu comida o aroma favorito de hoy"
  },
  {
    step: 5,
    audioKey: 'juguetemascota',
    title: "Emoción positiva 💖",
    prompt: "Cuentame, ¿tienes un juguete favorito o mascota? ¿Cuál es su nombre y cómo es?",
    shortAction: "Dime tu persona, juguete o mascota favorita"
  },
  {
    step: 6,
    audioKey: 'detalles',
    title: "Hagamos algo 💖",
    prompt: "¿Qué cinco detalles pequeños hay a tu alrededor?",
    shortAction: "Detalles pequeños"
  },
  {
    step: 7,
    audioKey: 'juguemos',
    title: "Hagamos algo 💖",
    prompt: "¿Quieres contarme cómo te sientes? Recuerda que todo estará bien",
    shortAction: "Contar mis sentimientos"
  }
];

// CÁLCULO DE EDAD SEGÚN FECHA DE NACIMIENTO
function calculateAgeFromBirthDate(birthDateStr) {
  if (!birthDateStr) return null;
  const parts = birthDateStr.split('-');
  if (parts.length !== 3) return null;
  const birth = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

// ELEMENTOS DOM
const DOM = {
  // Navegación
  btnLogoHome: document.getElementById('btnLogoHome'),
  headerLogoBox: document.getElementById('headerLogoBox'),
  headerDefaultLogo: document.getElementById('headerDefaultLogo'),
  headerChildAvatarImg: document.getElementById('headerChildAvatarImg'),
  headerBrandLogoImg: document.getElementById('headerBrandLogoImg'),
  badgeChangePhoto: document.getElementById('badgeChangePhoto'),
  appSubheader: document.getElementById('appSubheader'),
  userBadge: document.getElementById('userBadge'),
  userRoleIcon: document.getElementById('userRoleIcon'),
  userNameDisplay: document.getElementById('userNameDisplay'),
  btnOpenChildKey: document.getElementById('btnOpenChildKey'),
  btnLogout: document.getElementById('btnLogout'),
  btnSoundToggle: document.getElementById('btnSoundToggle'),
  fileProtocolWarning: document.getElementById('fileProtocolWarning'),

  // Vistas
  viewAuth: document.getElementById('viewAuth'),
  viewChild: document.getElementById('viewChild'),
  viewParent: document.getElementById('viewParent'),
  viewDoctor: document.getElementById('viewDoctor'),

  // Auth
  tabRoleChild: document.getElementById('tabRoleChild'),
  tabRoleParent: document.getElementById('tabRoleParent'),
  tabRoleDoctor: document.getElementById('tabRoleDoctor'),
  formChildContainer: document.getElementById('formChildContainer'),
  formParentContainer: document.getElementById('formParentContainer'),
  formDoctorContainer: document.getElementById('formDoctorContainer'),
  btnChildTabLogin: document.getElementById('btnChildTabLogin'),
  btnChildTabRegister: document.getElementById('btnChildTabRegister'),
  formLoginChild: document.getElementById('formLoginChild'),
  childLoginName: document.getElementById('childLoginName'),
  childLoginPassword: document.getElementById('childLoginPassword'),
  formRegisterChild: document.getElementById('formRegisterChild'),
  regChildName: document.getElementById('regChildName'),
  regChildBirthDate: document.getElementById('regChildBirthDate'),
  lblCalculatedAge: document.getElementById('lblCalculatedAge'),
  regChildParentPhone: document.getElementById('regChildParentPhone'),
  regChildPassword: document.getElementById('regChildPassword'),
  regChildTerms: document.getElementById('regChildTerms'),

  // Auth Papás
  btnParentTabRegister: document.getElementById('btnParentTabRegister'),
  btnParentTabLogin: document.getElementById('btnParentTabLogin'),
  formRegisterParent: document.getElementById('formRegisterParent'),
  parentRegFullName: document.getElementById('parentRegFullName'),
  parentRegPhone: document.getElementById('parentRegPhone'),
  parentRegEmail: document.getElementById('parentRegEmail'),
  parentRegAddress: document.getElementById('parentRegAddress'),
  parentRegPassword: document.getElementById('parentRegPassword'),
  parentRegTerms: document.getElementById('parentRegTerms'),
  linkTermsParentModal: document.getElementById('linkTermsParentModal'),
  formParentLogin: document.getElementById('formParentLogin'),
  parentLoginPhoneOrName: document.getElementById('parentLoginPhoneOrName'),
  parentLoginPassword: document.getElementById('parentLoginPassword'),
  btnForgotParentPass: document.getElementById('btnForgotParentPass'),

  // Vista Papás (Portal Familiar)
  txtParentGreeting: document.getElementById('txtParentGreeting'),
  txtParentRelationshipBadge: document.getElementById('txtParentRelationshipBadge'),
  txtParentPhoneDisplay: document.getElementById('txtParentPhoneDisplay'),
  txtParentAddressDisplay: document.getElementById('txtParentAddressDisplay'),
  btnParentAddNewChild: document.getElementById('btnParentAddNewChild'),
  btnParentSOS: document.getElementById('btnParentSOS'),
  lblParentChildrenCount: document.getElementById('lblParentChildrenCount'),
  parentChildrenListContainer: document.getElementById('parentChildrenListContainer'),
  formLoginDoctor: document.getElementById('formLoginDoctor'),
  docUsername: document.getElementById('docUsername'),
  docPassword: document.getElementById('docPassword'),
  btnDocTabLogin: document.getElementById('btnDocTabLogin'),
  btnDocTabRegister: document.getElementById('btnDocTabRegister'),
  formRegisterDoctor: document.getElementById('formRegisterDoctor'),
  docRegName: document.getElementById('docRegName'),
  docRegCedula: document.getElementById('docRegCedula'),
  docRegHospital: document.getElementById('docRegHospital'),
  docRegUsername: document.getElementById('docRegUsername'),
  docRegEmail: document.getElementById('docRegEmail'),
  docRegPassword: document.getElementById('docRegPassword'),
  linkTermsModal: document.getElementById('linkTermsModal'),

  // Vista Niño
  txtChildGreeting: document.getElementById('txtChildGreeting'),
  btnChildShowKey: document.getElementById('btnChildShowKey'),
  childBadgeKey: document.getElementById('childBadgeKey'),
  avatarDialogue: document.getElementById('avatarDialogue'),
  btnReplayVoice: document.getElementById('btnReplayVoice'),
  avatarContainer: document.getElementById('avatarContainer'),
  bearSvg: document.getElementById('bearSvg'),
  bearBody: document.getElementById('bearBody'),
  bearBelly: document.getElementById('bearBelly'),
  bearMouth: document.getElementById('bearMouth'),
  cheekLeft: document.getElementById('cheekLeft'),
  cheekRight: document.getElementById('cheekRight'),
  sweatDrops: document.getElementById('sweatDrops'),
  avatarHalo: document.getElementById('avatarHalo'),
  btnGrounding: document.getElementById('btnGrounding'),
  btnGroundingText: document.getElementById('btnGroundingText'),
  btnRecord: document.getElementById('btnRecord'),
  recordIcon: document.getElementById('recordIcon'),
  btnRecordText: document.getElementById('btnRecordText'),
voiceCalibrationModal: document.getElementById('voiceCalibrationModal'),
calibrationStep: document.getElementById('calibrationStep'),
calibrationText: document.getElementById('calibrationText'),
calibrationTimer: document.getElementById('calibrationTimer'),
calibrationStatus: document.getElementById('calibrationStatus'),
btnStartCalibration: document.getElementById('btnStartCalibration'),
btnCancelCalibration: document.getElementById('btnCancelCalibration'),
  btnStopBreathingGame: document.getElementById('btnStopBreathingGame'),
  mobileAudioCapture: document.getElementById('mobileAudioCapture'),
  mobileMicBadge: document.getElementById('mobileMicBadge'),
  btnHelpMobileMic: document.getElementById('btnHelpMobileMic'),
  micIndicator: document.getElementById('micIndicator'),
  micDot: document.getElementById('micDot'),
  micText: document.getElementById('micText'),
  liveBars: document.getElementById('liveBars'),
  breathingPacer: document.getElementById('breathingPacer'),
  pacerCircle: document.getElementById('pacerCircle'),
  pacerAction: document.getElementById('pacerAction'),
  pacerTimer: document.getElementById('pacerTimer'),
  deflateProgressContainer: document.getElementById('deflateProgressContainer'),
  deflateBar: document.getElementById('deflateBar'),
  deflatePercent: document.getElementById('deflatePercent'),

  // Vista Médico
  doctorPatientList: document.getElementById('doctorPatientList'),
  inputSearchPatient: document.getElementById('inputSearchPatient'),
  btnOpenPairModal: document.getElementById('btnOpenPairModal'),
  btnExportBackup: document.getElementById('btnExportBackup'),
  btnImportBackup: document.getElementById('btnImportBackup'),
  fileInputBackup: document.getElementById('fileInputBackup'),
  docPatientName: document.getElementById('docPatientName'),
  docPatientRiskBadge: document.getElementById('docPatientRiskBadge'),
  docPatientMeta: document.getElementById('docPatientMeta'),
  selectPatientSession: document.getElementById('selectPatientSession'),
  metricRPM: document.getElementById('metricRPM'),
  metricHz: document.getElementById('metricHz'),
  metricDiagnostico: document.getElementById('metricDiagnostico'),
  cardEstadoClinico: document.getElementById('cardEstadoClinico'),
  metricTotalSessions: document.getElementById('metricTotalSessions'),
  metricDuration: document.getElementById('metricDuration'),
  chartEnvelope: document.getElementById('chartEnvelope'),
  chartWaveform: document.getElementById('chartWaveform'),
  chartPlaceholder: document.getElementById('chartPlaceholder'),
  wavePlaceholder: document.getElementById('wavePlaceholder'),
  txtClinicalNotes: document.getElementById('txtClinicalNotes'),
  btnSaveNotes: document.getElementById('btnSaveNotes'),
  lblNotesSaved: document.getElementById('lblNotesSaved'),
  sessionLog: document.getElementById('sessionLog'),

  // Modales
  modalChildKey: document.getElementById('modalChildKey'),
  btnCloseChildKey: document.getElementById('btnCloseChildKey'),
  btnDismissChildKey: document.getElementById('btnDismissChildKey'),
  txtPairingCode: document.getElementById('txtPairingCode'),

  modalDoctorPair: document.getElementById('modalDoctorPair'),
  btnCloseDoctorPair: document.getElementById('btnCloseDoctorPair'),
  btnCancelDoctorPair: document.getElementById('btnCancelDoctorPair'),
  inputPairCode: document.getElementById('inputPairCode'),
  inputPairChildName: document.getElementById('inputPairChildName'),
  inputPairChildAge: document.getElementById('inputPairChildAge'),
  btnSubmitPair: document.getElementById('btnSubmitPair'),

  modalTerms: document.getElementById('modalTerms'),
  btnCloseTermsModal: document.getElementById('btnCloseTermsModal'),

  modalMobileMicHelp: document.getElementById('modalMobileMicHelp'),
  btnCloseMobileMicHelp: document.getElementById('btnCloseMobileMicHelp'),
  btnDismissMobileMicHelp: document.getElementById('btnDismissMobileMicHelp'),
  txtMobileHelpUrl: document.getElementById('txtMobileHelpUrl'),

  // Botones y Modales SOS / Emergencia
  btnChildSOS: document.getElementById('btnChildSOS'),
  btnFooterEmergency: document.getElementById('btnFooterEmergency'),
  modalEmergencySOS: document.getElementById('modalEmergencySOS'),
  btnCloseEmergencySOS: document.getElementById('btnCloseEmergencySOS'),
  btnDismissEmergencySOS: document.getElementById('btnDismissEmergencySOS'),
  sosParentPhoneDisplay: document.getElementById('sosParentPhoneDisplay'),
  btnCallParent: document.getElementById('btnCallParent'),
  btnWhatsappParent: document.getElementById('btnWhatsappParent'),

  // Próxima Cita en Pantalla Niño
  childAppointmentBanner: document.getElementById('childAppointmentBanner'),
  badgeChildApptStatus: document.getElementById('badgeChildApptStatus'),
  txtChildApptModality: document.getElementById('txtChildApptModality'),
  txtChildApptDateTime: document.getElementById('txtChildApptDateTime'),
  txtChildApptDoctor: document.getElementById('txtChildApptDoctor'),
  txtChildApptNotes: document.getElementById('txtChildApptNotes'),
  btnRemindChildAppt: document.getElementById('btnRemindChildAppt'),

  // Agendar Cita en Pantalla Médico
  boxCurrentPatientAppointment: document.getElementById('boxCurrentPatientAppointment'),
  txtCurrentApptTitle: document.getElementById('txtCurrentApptTitle'),
  txtCurrentApptDetails: document.getElementById('txtCurrentApptDetails'),
  btnCancelAppointment: document.getElementById('btnCancelAppointment'),
  formScheduleAppointment: document.getElementById('formScheduleAppointment'),
  inputApptDate: document.getElementById('inputApptDate'),
  inputApptTime: document.getElementById('inputApptTime'),
  inputApptType: document.getElementById('inputApptType'),
  inputApptNotes: document.getElementById('inputApptNotes'),
  btnSubmitAppointment: document.getElementById('btnSubmitAppointment'),
  lblAppointmentSaved: document.getElementById('lblAppointmentSaved'),

  // Términos y Condiciones Médicos
  regDocTerms: document.getElementById('regDocTerms'),
  linkTermsDocModal: document.getElementById('linkTermsDocModal'),
  modalDocTerms: document.getElementById('modalDocTerms'),
  btnCloseDocTermsModal: document.getElementById('btnCloseDocTermsModal'),
  btnOpenDocTermsFromPortal: document.getElementById('btnOpenDocTermsFromPortal'),
  btnFooterTermsChild: document.getElementById('btnFooterTermsChild'),
  btnFooterTermsDoc: document.getElementById('btnFooterTermsDoc'),

  // Recuperación de Contraseña (Niño, Médico y Tutor)
  btnForgotChildPass: document.getElementById('btnForgotChildPass'),
  btnForgotDocPass: document.getElementById('btnForgotDocPass'),
  modalRecoverChild: document.getElementById('modalRecoverChild'),
  btnCloseRecoverChild: document.getElementById('btnCloseRecoverChild'),
  formRecoverChildSearch: document.getElementById('formRecoverChildSearch'),
  inputRecoverChildName: document.getElementById('inputRecoverChildName'),
  inputRecoverChildPhoneOrCode: document.getElementById('inputRecoverChildPhoneOrCode'),
  recoverChildError: document.getElementById('recoverChildError'),
  recoverChildResult: document.getElementById('recoverChildResult'),
  txtRecoverChildFoundName: document.getElementById('txtRecoverChildFoundName'),
  txtRecoverChildCurrentPass: document.getElementById('txtRecoverChildCurrentPass'),
  txtRecoverChildParentEmail: document.getElementById('txtRecoverChildParentEmail'),
  txtRecoverChildSimulatedCode: document.getElementById('txtRecoverChildSimulatedCode'),
  btnAutofillChildCode: document.getElementById('btnAutofillChildCode'),
  inputRecoverChildVerificationCode: document.getElementById('inputRecoverChildVerificationCode'),
  inputRecoverChildNewPass: document.getElementById('inputRecoverChildNewPass'),
  recoverChildCodeError: document.getElementById('recoverChildCodeError'),
  btnRecoverChildApplyAndLogin: document.getElementById('btnRecoverChildApplyAndLogin'),

  modalRecoverDoctor: document.getElementById('modalRecoverDoctor'),
  btnCloseRecoverDoctor: document.getElementById('btnCloseRecoverDoctor'),
  formRecoverDocSearch: document.getElementById('formRecoverDocSearch'),
  inputRecoverDocUsername: document.getElementById('inputRecoverDocUsername'),
  inputRecoverDocCedulaOrName: document.getElementById('inputRecoverDocCedulaOrName'),
  recoverDocError: document.getElementById('recoverDocError'),
  recoverDocResult: document.getElementById('recoverDocResult'),
  txtRecoverDocFoundName: document.getElementById('txtRecoverDocFoundName'),
  txtRecoverDocFoundHospital: document.getElementById('txtRecoverDocFoundHospital'),
  txtRecoverDocCurrentPass: document.getElementById('txtRecoverDocCurrentPass'),
  txtRecoverDocTargetEmail: document.getElementById('txtRecoverDocTargetEmail'),
  txtRecoverDocSimulatedCode: document.getElementById('txtRecoverDocSimulatedCode'),
  btnAutofillDocCode: document.getElementById('btnAutofillDocCode'),
  inputRecoverDocVerificationCode: document.getElementById('inputRecoverDocVerificationCode'),
  inputRecoverDocNewPass: document.getElementById('inputRecoverDocNewPass'),
  recoverDocCodeError: document.getElementById('recoverDocCodeError'),
  btnRecoverDocApplyAndLogin: document.getElementById('btnRecoverDocApplyAndLogin'),

  // Recuperación Tutor (Padre / Madre)
  modalRecoverParent: document.getElementById('modalRecoverParent'),
  btnCloseRecoverParent: document.getElementById('btnCloseRecoverParent'),
  formRecoverParentStep1: document.getElementById('formRecoverParentStep1'),
  inputRecoverParentEmail: document.getElementById('inputRecoverParentEmail'),
  recoverParentError: document.getElementById('recoverParentError'),
  containerRecoverParentStep2: document.getElementById('containerRecoverParentStep2'),
  txtRecoverParentTargetEmail: document.getElementById('txtRecoverParentTargetEmail'),
  txtRecoverParentSimulatedCode: document.getElementById('txtRecoverParentSimulatedCode'),
  btnAutofillParentCode: document.getElementById('btnAutofillParentCode'),
  formRecoverParentStep2: document.getElementById('formRecoverParentStep2'),
  inputRecoverParentCode: document.getElementById('inputRecoverParentCode'),
  inputRecoverParentNewPass: document.getElementById('inputRecoverParentNewPass'),
  recoverParentStep2Error: document.getElementById('recoverParentStep2Error'),

  // Verificación de Correo (Registro Tutor y Médico)
  modalEmailVerification: document.getElementById('modalEmailVerification'),
  btnCloseEmailVerification: document.getElementById('btnCloseEmailVerification'),
  txtEmailVerifyTarget: document.getElementById('txtEmailVerifyTarget'),
  txtSimulatedEmailCode: document.getElementById('txtSimulatedEmailCode'),
  btnAutofillEmailCode: document.getElementById('btnAutofillEmailCode'),
  formEmailVerification: document.getElementById('formEmailVerification'),
  inputEmailVerificationCode: document.getElementById('inputEmailVerificationCode'),
  emailVerifyError: document.getElementById('emailVerifyError'),
  btnSubmitEmailVerify: document.getElementById('btnSubmitEmailVerify'),
  btnResendEmailCode: document.getElementById('btnResendEmailCode'),
  btnCancelEmailVerification: document.getElementById('btnCancelEmailVerification'),

  // Onboarding Primer Ingreso del Niño
  modalChildFirstTimeOnboarding: document.getElementById('modalChildFirstTimeOnboarding'),
  formChildOnboarding: document.getElementById('formChildOnboarding'),
  inputChildNickname: document.getElementById('inputChildNickname'),
  btnSubmitChildOnboarding: document.getElementById('btnSubmitChildOnboarding'),
  avatarOptionBear: document.getElementById('avatarOptionBear'),
  gridOnboardingPhotos: document.getElementById('gridOnboardingPhotos'),
  inputOnboardingSelectedPhoto: document.getElementById('inputOnboardingSelectedPhoto'),

  // Modal para Elegir Foto de Perfil del Niño (10 opciones)
  childBadgeAvatarImg: document.getElementById('childBadgeAvatarImg'),
  btnChildChangeAvatar: document.getElementById('btnChildChangeAvatar'),
  modalSelectChildProfilePhoto: document.getElementById('modalSelectChildProfilePhoto'),
  btnClosePhotoPickerModal: document.getElementById('btnClosePhotoPickerModal'),
  btnCancelPhotoPicker: document.getElementById('btnCancelPhotoPicker'),
  btnSaveChildProfilePhoto: document.getElementById('btnSaveChildProfilePhoto'),
  gridProfilePhotosPicker: document.getElementById('gridProfilePhotosPicker'),

  // Modal para Elegir Compañero de Juegos Animado (5 animalitos)
  btnChildChangeCompanion: document.getElementById('btnChildChangeCompanion'),
  modalSelectChildCompanionAvatar: document.getElementById('modalSelectChildCompanionAvatar'),
  btnCloseCompanionPickerModal: document.getElementById('btnCloseCompanionPickerModal'),
  btnCancelCompanionPicker: document.getElementById('btnCancelCompanionPicker'),
  btnSaveChildCompanionAvatar: document.getElementById('btnSaveChildCompanionAvatar'),
  gridCompanionAvatarsPicker: document.getElementById('gridCompanionAvatarsPicker'),
  gridOnboardingCompanions: document.getElementById('gridOnboardingCompanions'),
  inputOnboardingSelectedCompanion: document.getElementById('inputOnboardingSelectedCompanion'),
  avatarVariantBear: document.getElementById('avatarVariantBear'),
  avatarVariantPinguino: document.getElementById('avatarVariantPinguino'),
  avatarVariantPuerco: document.getElementById('avatarVariantPuerco'),
  avatarVariantRana: document.getElementById('avatarVariantRana'),
  avatarVariantVaca: document.getElementById('avatarVariantVaca'),

  // Modal Registrar a otro Hijo (Portal Familiar)
  modalParentRegisterAnotherChild: document.getElementById('modalParentRegisterAnotherChild'),
  btnCloseParentRegisterChild: document.getElementById('btnCloseParentRegisterChild'),
  formParentRegisterAnotherChild: document.getElementById('formParentRegisterAnotherChild'),
  anotherChildName: document.getElementById('anotherChildName'),
  anotherChildBirthDate: document.getElementById('anotherChildBirthDate'),
  lblAnotherCalculatedAge: document.getElementById('lblAnotherCalculatedAge'),
  anotherChildPassword: document.getElementById('anotherChildPassword'),

  // Chat Familiar Interno (tipo WhatsApp dentro de la plataforma)
  chatMessagesList: document.getElementById('chatMessagesList'),
  formFamilyChat: document.getElementById('formFamilyChat'),
  inputFamilyChatMessage: document.getElementById('inputFamilyChatMessage'),
  btnSendFamilyChatMessage: document.getElementById('btnSendFamilyChatMessage'),
  txtChatCounterpartName: document.getElementById('txtChatCounterpartName'),
  txtChatStatusSubtitle: document.getElementById('txtChatStatusSubtitle'),
  chatQuickPhrasesContainer: document.getElementById('chatQuickPhrasesContainer'),

  // Nota Post-It junto al Osito Balú
  containerPostItChild: document.getElementById('containerPostItChild'),
  postItAuthorTitle: document.getElementById('postItAuthorTitle'),
  postItMessageText: document.getElementById('postItMessageText'),
  postItSignature: document.getElementById('postItSignature'),
  postItDate: document.getElementById('postItDate'),

  // Modal para que el Padre edite el Post-It
  modalEditPostIt: document.getElementById('modalEditPostIt'),
  btnCloseEditPostIt: document.getElementById('btnCloseEditPostIt'),
  btnCancelEditPostIt: document.getElementById('btnCancelEditPostIt'),
  formEditPostIt: document.getElementById('formEditPostIt'),
  inputPostItText: document.getElementById('inputPostItText'),
  lblPostItTargetChild: document.getElementById('lblPostItTargetChild'),
  lblPostItCharCount: document.getElementById('lblPostItCharCount'),
  btnSavePostIt: document.getElementById('btnSavePostIt'),

  // Validación y Error de Vinculación Médica
  doctorPairError: document.getElementById('doctorPairError'),

  // Botón SOS / Mensajes Papás
  btnParentSOS: document.getElementById('btnParentSOS'),
};

// ============================================================================
// INICIALIZACIÓN CON PERSISTENCIA COMPLETA
// ============================================================================
async function initApp() {
  await DB.init();
  checkProtocol();
  initVoiceEngine();
  initCharts();
  setupEventListeners();

  if (window.BALU_LOGO_BASE64 && DOM.headerBrandLogoImg) {
    DOM.headerBrandLogoImg.src = window.BALU_LOGO_BASE64;
  }

  // Registro de Service Worker para PWA / Móvil
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Configurar indicador de micrófono para teléfonos celulares
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (DOM.mobileMicBadge && (isMobileDevice || !window.isSecureContext)) {
    DOM.mobileMicBadge.classList.remove('hidden');
    DOM.mobileMicBadge.classList.add('flex');
  }
  if (DOM.txtMobileHelpUrl) {
    DOM.txtMobileHelpUrl.textContent = window.location.origin;
  }

  // Restaurar sesión activa si existe en memoria (para que NO se pierda al cerrar y reabrir)
  const savedUser = DB.getCurrentUser();
  if (savedUser) {
    console.log("💾 Sesión activa recuperada de memoria:", savedUser.name);
    applyUserSession(savedUser);
  } else {
    showView('auth');
  }
}

document.addEventListener('DOMContentLoaded', initApp);

function checkProtocol() {
  if (window.location.protocol === 'file:' && DOM.fileProtocolWarning) {
    DOM.fileProtocolWarning.classList.remove('hidden');
  }
}

// ============================================================================
// GESTIÓN DE FOTO DE PERFIL DEL NIÑO (perfil/1.png a 10.png)
// ============================================================================
function updateHeaderProfilePhoto(role, photoName) {
  if (role === 'child') {
    const src = getProfilePhotoSource(photoName || '1.png');
    if (DOM.headerDefaultLogo) DOM.headerDefaultLogo.classList.add('hidden');
    if (DOM.headerChildAvatarImg) {
      DOM.headerChildAvatarImg.classList.remove('hidden');
      DOM.headerChildAvatarImg.src = src;
    }
    if (DOM.badgeChangePhoto) DOM.badgeChangePhoto.classList.remove('hidden');
    if (DOM.childBadgeAvatarImg) {
      DOM.childBadgeAvatarImg.src = src;
    }
  } else {
    if (DOM.headerDefaultLogo) DOM.headerDefaultLogo.classList.remove('hidden');
    if (DOM.headerChildAvatarImg) DOM.headerChildAvatarImg.classList.add('hidden');
    if (DOM.badgeChangePhoto) DOM.badgeChangePhoto.classList.add('hidden');
  }
}

function renderProfilePhotoPickerGrid(container, selectedPhoto, onSelectCallback) {
  if (!container) return;
  container.innerHTML = '';

  PERFIL_PHOTOS.forEach((photoName, idx) => {
    const isSelected = photoName === selectedPhoto;
    const card = document.createElement('div');
    card.className = `cursor-pointer p-1.5 rounded-2xl flex flex-col items-center text-center transition-all transform ${
      isSelected
        ? 'border-2 border-amber-500 bg-amber-50 ring-2 ring-amber-400 scale-105 shadow-md'
        : 'border border-slate-200 bg-white hover:border-amber-300 hover:scale-102 hover:shadow-xs'
    }`;
    card.title = `Foto de Perfil ${idx + 1}`;

    const img = document.createElement('img');
    img.src = getProfilePhotoSource(photoName);
    img.alt = `Foto de Perfil ${idx + 1}`;
    img.className = 'w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover pointer-events-none';

    const lbl = document.createElement('span');
    lbl.className = `text-[10px] font-bold mt-1 ${isSelected ? 'text-amber-800' : 'text-slate-500'}`;
    lbl.textContent = isSelected ? '✓ Elegida' : `Foto ${idx + 1}`;

    card.appendChild(img);
    card.appendChild(lbl);

    card.addEventListener('click', () => {
      if (onSelectCallback) onSelectCallback(photoName);
      renderProfilePhotoPickerGrid(container, photoName, onSelectCallback);
    });

    container.appendChild(card);
  });
}

function openChildProfilePhotoModal() {
  if (!state.currentUser || state.currentUser.role !== 'child') return;
  const currentPhoto = state.currentUser.profilePhoto || state.currentUser.avatar || '1.png';
  state.selectedPhotoInPicker = currentPhoto;

  renderProfilePhotoPickerGrid(DOM.gridProfilePhotosPicker, currentPhoto, (newPhoto) => {
    state.selectedPhotoInPicker = newPhoto;
  });

  if (DOM.modalSelectChildProfilePhoto) {
    DOM.modalSelectChildProfilePhoto.classList.remove('hidden');
  }
}

// ============================================================================
// GESTIÓN DE COMPAÑERO DE JUEGOS ANIMADO (5 AVATARES: OSO, PINGÜINO, PUERCO, RANA, VACA)
// ============================================================================
function getActiveCompanionId() {
  if (state.currentUser && state.currentUser.role === 'child' && state.currentUser.companionAvatar) {
    return state.currentUser.companionAvatar;
  }
  return 'bear';
}

function getActiveAvatarGroup() {
  const activeId = getActiveCompanionId();
  const info = COMPANION_AVATARS.find(a => a.id === activeId) || COMPANION_AVATARS[0];
  return document.getElementById(info.variantId) || DOM.avatarVariantBear;
}

function applyCompanionAvatar(companionId) {
  const valid = COMPANION_AVATARS.find(a => a.id === companionId) || COMPANION_AVATARS[0];
  COMPANION_AVATARS.forEach(a => {
    const el = document.getElementById(a.variantId);
    if (el) {
      if (a.id === valid.id) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    }
  });
}

function renderCompanionAvatarPickerGrid(container, selectedId, onSelectCallback, compact = false) {
  if (!container) return;
  container.innerHTML = '';

  COMPANION_AVATARS.forEach(av => {
    const isSelected = av.id === selectedId;
    const card = document.createElement('div');
    card.className = `cursor-pointer ${compact ? 'p-1.5' : 'p-3'} rounded-2xl flex flex-col items-center text-center transition-all transform ${
      isSelected
        ? 'border-2 border-indigo-500 bg-indigo-50 ring-2 ring-indigo-300 scale-105 shadow-md'
        : 'border border-slate-200 bg-white hover:border-indigo-300 hover:scale-102 hover:shadow-xs'
    }`;
    card.title = av.name;

    // Clonar la vista previa SVG real del animalito sin duplicar código
    const sourceGroup = document.getElementById(av.variantId);
    if (sourceGroup) {
      const previewSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      previewSvg.setAttribute('viewBox', '0 0 300 300');
      previewSvg.setAttribute('class', compact ? 'w-12 h-12 pointer-events-none' : 'w-20 h-20 pointer-events-none');
      const cloned = sourceGroup.cloneNode(true);
      cloned.removeAttribute('id');
      cloned.classList.remove('hidden');
      cloned.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      previewSvg.appendChild(cloned);
      card.appendChild(previewSvg);
    }

    const title = document.createElement('strong');
    title.className = `font-['Fredoka'] font-bold ${compact ? 'text-[10px]' : 'text-xs'} ${isSelected ? 'text-indigo-950' : 'text-slate-700'} leading-tight mt-1`;
    title.textContent = av.name;
    card.appendChild(title);

    if (!compact || isSelected) {
      const badge = document.createElement('span');
      badge.className = `text-[9px] font-black px-1.5 py-0.5 rounded-md mt-1 ${isSelected ? 'bg-indigo-200 text-indigo-800' : 'bg-slate-100 text-slate-500'}`;
      badge.textContent = isSelected ? '✓ Elegido' : 'Elegir';
      card.appendChild(badge);
    }

    card.addEventListener('click', () => {
      if (onSelectCallback) onSelectCallback(av.id);
      renderCompanionAvatarPickerGrid(container, av.id, onSelectCallback, compact);
    });

    container.appendChild(card);
  });
}

function openChildCompanionModal() {
  if (!state.currentUser || state.currentUser.role !== 'child') return;
  const currentId = state.currentUser.companionAvatar || 'bear';
  state.selectedCompanionInPicker = currentId;

  renderCompanionAvatarPickerGrid(DOM.gridCompanionAvatarsPicker, currentId, (newId) => {
    state.selectedCompanionInPicker = newId;
  }, false);

  if (DOM.modalSelectChildCompanionAvatar) {
    DOM.modalSelectChildCompanionAvatar.classList.remove('hidden');
  }
}

// ============================================================================
// CONTROLADOR DE VISTAS Y AUTENTICACIÓN
// ============================================================================
function showView(viewName) {
  DOM.viewAuth.classList.add('hidden');
  DOM.viewChild.classList.add('hidden');
  if (DOM.viewParent) DOM.viewParent.classList.add('hidden');
  DOM.viewDoctor.classList.add('hidden');

  if (viewName === 'auth') {
    DOM.viewAuth.classList.remove('hidden');
    DOM.userBadge.classList.add('hidden');
    DOM.btnLogout.classList.add('hidden');
    if (DOM.btnOpenChildKey) DOM.btnOpenChildKey.classList.add('hidden');
    if (DOM.appSubheader) DOM.appSubheader.textContent = "Telemedicina Pediátrica • Control de Acceso";
    updateHeaderProfilePhoto('auth', null);
  } else if (viewName === 'child') {
    DOM.viewChild.classList.remove('hidden');
    DOM.userBadge.classList.remove('hidden');
    DOM.btnLogout.classList.remove('hidden');
    if (DOM.btnOpenChildKey) DOM.btnOpenChildKey.classList.remove('hidden');
    if (DOM.appSubheader) DOM.appSubheader.textContent = "";
    const childPhoto = state.currentUser ? (state.currentUser.profilePhoto || state.currentUser.avatar || '1.png') : '1.png';
    updateHeaderProfilePhoto('child', childPhoto);
    if (state.currentUser && state.currentUser.role === 'child') {
      renderChildAppointment(state.currentUser);
      renderPostIt(state.currentUser);
    }
  } else if (viewName === 'parent') {
    if (DOM.viewParent) DOM.viewParent.classList.remove('hidden');
    DOM.userBadge.classList.remove('hidden');
    DOM.btnLogout.classList.remove('hidden');
    if (DOM.btnOpenChildKey) DOM.btnOpenChildKey.classList.add('hidden');
    if (DOM.appSubheader) DOM.appSubheader.textContent = "Portal Familiar • Supervisión y Acompañamiento";
    updateHeaderProfilePhoto('parent', null);
  } else if (viewName === 'doctor') {
    DOM.viewDoctor.classList.remove('hidden');
    DOM.userBadge.classList.remove('hidden');
    DOM.btnLogout.classList.remove('hidden');
    if (DOM.btnOpenChildKey) DOM.btnOpenChildKey.classList.add('hidden');
    if (DOM.appSubheader) DOM.appSubheader.textContent = "Portal Clínico de Monitoreo Pediátrico";
    updateHeaderProfilePhoto('doctor', null);
  }
}

function applyUserSession(user) {
  stopGuidedBreathingBiofeedback(true);
  state.currentUser = user;
  DB.setCurrentUser(user);
  DOM.userNameDisplay.textContent = user.name || user.username;

  if (user.role === 'child') {
    DOM.userRoleIcon.textContent = "🧸";
    const displayName = user.nickname || user.name;
    DOM.txtChildGreeting.textContent = displayName;
    const key = user.pairingCode || 'BALU-0000';
    if (DOM.txtPairingCode) DOM.txtPairingCode.textContent = key;
    if (DOM.childBadgeKey) DOM.childBadgeKey.textContent = key;
    const photo = user.profilePhoto || user.avatar || '1.png';
    updateHeaderProfilePhoto('child', photo);
    applyCompanionAvatar(user.companionAvatar || 'bear');
    showView('child');
    renderChildAppointment(user.id);
    renderPostIt(user);

    // Reiniciar baraja aleatoria al iniciar sesión del niño
    if (DOM.btnGroundingText) DOM.btnGroundingText.textContent = "Vamos a jugar";
    state.groundingDeck = [];
    state.lastGroundingPromptIndex = -1;
    state.groundingStepInRound = 0;

    // Saludo personalizado con su nombre/apodo elegido al estilo alegre de Koda
    const greeting = `¡Hola ${displayName}! ¡Qué emoción que estés aquí! Soy Balú 🧸. Tu compañero de aventuras. ¡Vamos a jugar juntos!`;
    DOM.avatarDialogue.textContent = greeting;
    state.lastSpokenText = greeting;
    state.lastAudioKey = 'saludo';
    state.pendingAutoGreeting = { text: greeting, audioKey: 'saludo' };
    speakAvatar(greeting, null, 'saludo');
    if (
  state.currentUser &&
  state.currentUser.role === 'child' &&
  !localStorage.getItem(
    `balu_voice_calibration_${state.currentUser.id}`
  )
) {
  setTimeout(openVoiceCalibration, 1000);
}
  } else if (user.role === 'parent') {
    DOM.userRoleIcon.textContent = "👨‍👩‍👧‍👦";
    DOM.userNameDisplay.textContent = user.fullName || user.name;
    showView('parent');
    loadParentDashboard();

  } else if (user.role === 'doctor') {
    DOM.userRoleIcon.textContent = "🩺";
    showView('doctor');
    loadDoctorDashboard();
  }
}

function openChildOnboardingModal(child) {
  state.pendingOnboardingChild = child;
  const firstName = (child.name || '').trim().split(' ')[0] || '';
  if (DOM.inputChildNickname) {
    DOM.inputChildNickname.value = child.nickname || firstName;
  }
  const defaultCompanion = child.companionAvatar || 'bear';
  if (DOM.inputOnboardingSelectedCompanion) {
    DOM.inputOnboardingSelectedCompanion.value = defaultCompanion;
  }
  renderCompanionAvatarPickerGrid(DOM.gridOnboardingCompanions, defaultCompanion, (newCompanion) => {
    if (DOM.inputOnboardingSelectedCompanion) {
      DOM.inputOnboardingSelectedCompanion.value = newCompanion;
    }
  }, true);

  const defaultPhoto = (child.profilePhoto && child.profilePhoto !== 'bear') ? child.profilePhoto : '1.png';
  if (DOM.inputOnboardingSelectedPhoto) {
    DOM.inputOnboardingSelectedPhoto.value = defaultPhoto;
  }
  renderProfilePhotoPickerGrid(DOM.gridOnboardingPhotos, defaultPhoto, (newPhoto) => {
    if (DOM.inputOnboardingSelectedPhoto) {
      DOM.inputOnboardingSelectedPhoto.value = newPhoto;
    }
  });
  if (DOM.modalChildFirstTimeOnboarding) {
    DOM.modalChildFirstTimeOnboarding.classList.remove('hidden');
  }
}

function loadParentDashboard() {
  const parent = state.currentUser;
  if (!parent || parent.role !== 'parent') return;

  const displayName = parent.fullName || parent.name || 'Familia';
  if (DOM.txtParentGreeting) {
    DOM.txtParentGreeting.textContent = `Portal Familiar • ${displayName}`;
  }
  if (DOM.txtParentRelationshipBadge) {
    const rel = parent.relationship || 'Tutor';
    let icon = '🧑‍⚖️ ';
    if (rel === 'Padre') icon = '👨 ';
    else if (rel === 'Madre') icon = '👩 ';
    DOM.txtParentRelationshipBadge.textContent = `${icon}${rel}`;
  }
  if (DOM.txtParentPhoneDisplay) {
    DOM.txtParentPhoneDisplay.textContent = `📱 Teléfono: ${parent.phone || 'No especificado'}`;
  }
  if (DOM.txtParentAddressDisplay) {
    DOM.txtParentAddressDisplay.textContent = `📍 Domicilio: ${parent.address || 'No registrado'}`;
  }

  renderParentChildrenList();
}

function renderParentChildrenList() {
  const parent = state.currentUser;
  if (!parent) return;

  const children = DB.getChildrenForParent(parent);
  if (DOM.lblParentChildrenCount) {
    DOM.lblParentChildrenCount.textContent = `${children.length} hijo(a)${children.length === 1 ? '' : 's'} registrado(a)${children.length === 1 ? '' : 's'}`;
  }

  const container = DOM.parentChildrenListContainer;
  if (!container) return;

  if (children.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center bg-slate-50 rounded-2xl border border-slate-100">
        <span class="text-4xl block mb-2">👶</span>
        <h4 class="font-bold text-slate-700 text-sm">No tienes hijos registrados todavía</h4>
        <p class="text-xs text-slate-400 mt-1 mb-4">Haz clic en el botón para registrar a tu primer hijo(a).</p>
        <button type="button" onclick="document.getElementById('modalParentRegisterAnotherChild').classList.remove('hidden')" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all">
          ➕ Registrar a mi Hijo(a)
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = children.map(child => {
    const appt = DB.getAppointment(child);
    const hasAppt = !!appt;
    const formattedAppt = hasAppt ? formatAppointmentHuman(appt.date, appt.time) : '';
    const apptText = hasAppt
      ? `<span class="text-teal-700 font-bold">📅 Próxima teleconsulta:</span> ${formattedAppt} con ${appt.doctorName || 'Especialista'}`
      : `<span class="text-slate-400 italic">No hay citas médicas agendadas todavía</span>`;

    const nickDisplay = child.nickname
      ? `"${child.nickname}"`
      : '<span class="text-amber-600 font-normal italic">Elegirá su apodo al entrar</span>';

    const onboardingStatus = child.hasCompletedOnboarding
      ? `<span class="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">✓ Perfil configurado</span>`
      : `<span class="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">⏳ Pendiente de 1er ingreso</span>`;

    const postIt = DB.getPostIt(child);
    const postItText = postIt && postIt.text ? `"${postIt.text}"` : 'Sin nota pegada todavía';
    const postItDate = postIt && postIt.date ? ` • ${postIt.date}` : '';

    return `
      <div class="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div class="flex items-start sm:items-center gap-3.5 flex-1">
          <div class="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-3xl shrink-0 shadow-inner">
            🧸
          </div>
          <div class="text-left flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h4 class="font-['Fredoka'] font-bold text-lg text-slate-900">${child.name}</h4>
              ${onboardingStatus}
            </div>
            <p class="text-xs text-slate-500 mt-0.5">
              Apodo: <strong>${nickDisplay}</strong> • Edad: <strong>${child.age || 8} años</strong> • Clave Médica: <strong class="font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">${child.pairingCode}</strong>
            </p>
            
            <!-- Recuadro de Post-it activo pegado al osito Balú -->
            <div class="mt-2 text-xs bg-amber-50/80 p-2.5 rounded-xl border border-amber-200/70 text-amber-950 flex items-start gap-2">
              <span class="text-base shrink-0">📌</span>
              <div class="flex-1">
                <div class="flex items-center justify-between">
                  <strong class="font-bold text-amber-900">Post-it pegado al osito Balú:</strong>
                  <span class="text-[10px] text-amber-700/80 font-medium">${postItDate}</span>
                </div>
                <p class="italic text-[11px] text-amber-900/90 mt-0.5 line-clamp-2">${postItText}</p>
              </div>
            </div>

            <!-- Citas médicas -->
            <div class="mt-2 text-xs bg-slate-50 p-2 rounded-xl border border-slate-100">
              ${apptText}
            </div>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row md:flex-col gap-2 w-full md:w-auto shrink-0">
          <button type="button" onclick="openPostItModal('${child.id}')" class="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-['Fredoka'] font-bold text-xs border border-amber-300 transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-2xs">
            <span>📌</span> <span>Dejar Nota Post-it</span>
          </button>
          <button type="button" onclick="openFamilyChatModal('${child.id}')" class="px-3.5 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-['Fredoka'] font-bold text-xs border border-emerald-300 transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-2xs">
            <span>💬</span> <span>Chat con ${child.nickname || child.name.split(' ')[0]}</span>
          </button>
          <button type="button" onclick="parentEnterChildSession('${child.id}')" class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-pink-500 hover:from-amber-600 hover:to-pink-600 text-white font-['Fredoka'] font-bold text-xs shadow-md shadow-pink-200 transition-all flex items-center justify-center gap-1.5 active:scale-95">
            <span>🧸</span> <span>Entrar como ${child.nickname || child.name.split(' ')[0]}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

window.parentEnterChildSession = function(childId) {
  const users = DB.getUsers();
  const child = users.find(u => u.id === childId);
  if (!child) return;

  if (!child.hasCompletedOnboarding || !child.nickname) {
    openChildOnboardingModal(child);
  } else {
    applyUserSession(child);
  }
};

function generate6DigitCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function setupEventListeners() {
  // Desbloqueo universal de audio con cualquier interacción en pantalla
  const unlockAudio = () => {
    if (state.audioContext && state.audioContext.state === 'suspended') {
      state.audioContext.resume();
    }
    if ('speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    // Si había una reproducción de audio MP3 de ElevenLabs pendiente por autoplay bloqueado:
    if (state.pendingAudioPlayback) {
      const p = state.pendingAudioPlayback;
      state.pendingAudioPlayback = null;
      speakAvatar(p.text, p.onComplete, p.key);
      return;
    }
    // Si había saludo pendiente al ingresar el niño:
    if (state.pendingAutoGreeting && state.currentUser && state.currentUser.role === 'child') {
      const pending = state.pendingAutoGreeting;
      state.pendingAutoGreeting = null;
      const text = typeof pending === 'object' ? pending.text : pending;
      const key = typeof pending === 'object' ? pending.audioKey : 'saludo';
      speakAvatar(text, null, key);
    }
  };

  ['click', 'pointerdown', 'touchstart', 'keydown'].forEach(evtName => {
    document.addEventListener(evtName, unlockAudio, { passive: true });
  });

  // Pestañas Rol (Niño vs Papás vs Doctor)
  const updateRoleTabs = (activeRole) => {
    const activeClass = "py-2.5 px-1 rounded-xl font-['Fredoka'] font-bold text-xs sm:text-sm transition-all bg-white text-indigo-900 shadow-xs flex items-center justify-center gap-1";
    const inactiveClass = "py-2.5 px-1 rounded-xl font-['Fredoka'] font-bold text-xs sm:text-sm transition-all text-slate-500 hover:text-indigo-800 flex items-center justify-center gap-1";

    if (DOM.tabRoleChild) DOM.tabRoleChild.className = activeRole === 'child' ? activeClass : inactiveClass;
    if (DOM.tabRoleParent) DOM.tabRoleParent.className = activeRole === 'parent' ? activeClass : inactiveClass;
    if (DOM.tabRoleDoctor) DOM.tabRoleDoctor.className = activeRole === 'doctor' ? activeClass : inactiveClass;

    if (DOM.formChildContainer) DOM.formChildContainer.classList.toggle('hidden', activeRole !== 'child');
    if (DOM.formParentContainer) DOM.formParentContainer.classList.toggle('hidden', activeRole !== 'parent');
    if (DOM.formDoctorContainer) DOM.formDoctorContainer.classList.toggle('hidden', activeRole !== 'doctor');
  };

  if (DOM.tabRoleChild) {
    DOM.tabRoleChild.addEventListener('click', () => updateRoleTabs('child'));
  }
  if (DOM.tabRoleParent) {
    DOM.tabRoleParent.addEventListener('click', () => updateRoleTabs('parent'));
  }
  if (DOM.tabRoleDoctor) {
    DOM.tabRoleDoctor.addEventListener('click', () => updateRoleTabs('doctor'));
  }

  // Sub-Pestañas Papás: Crear Cuenta de Tutor vs Iniciar Sesión Papás
  if (DOM.btnParentTabRegister && DOM.btnParentTabLogin) {
    DOM.btnParentTabRegister.addEventListener('click', () => {
      DOM.btnParentTabRegister.className = "flex-1 py-1.5 rounded-lg bg-white text-indigo-900 shadow-xs transition-all";
      DOM.btnParentTabLogin.className = "flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 transition-all";
      if (DOM.formRegisterParent) DOM.formRegisterParent.classList.remove('hidden');
      if (DOM.formParentLogin) DOM.formParentLogin.classList.add('hidden');
    });

    DOM.btnParentTabLogin.addEventListener('click', () => {
      DOM.btnParentTabLogin.className = "flex-1 py-1.5 rounded-lg bg-white text-indigo-900 shadow-xs transition-all";
      DOM.btnParentTabRegister.className = "flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 transition-all";
      if (DOM.formParentLogin) DOM.formParentLogin.classList.remove('hidden');
      if (DOM.formRegisterParent) DOM.formRegisterParent.classList.add('hidden');
    });
  }

  // Cálculo en vivo de la edad con la fecha de cumpleaños en modal de registro del niño
  if (DOM.anotherChildBirthDate && DOM.lblAnotherCalculatedAge) {
    DOM.anotherChildBirthDate.addEventListener('input', (e) => {
      const age = calculateAgeFromBirthDate(e.target.value);
      DOM.lblAnotherCalculatedAge.textContent = (age !== null && age >= 0) ? `🎈 Edad: ${age} años` : '';
    });
  }

  // Enlace a Términos desde registro de papás
  if (DOM.linkTermsParentModal && DOM.modalTerms) {
    DOM.linkTermsParentModal.addEventListener('click', (e) => {
      e.preventDefault();
      DOM.modalTerms.classList.remove('hidden');
    });
  }

  // Registro del Padre, Madre o Tutor (Paso 1: Se registra primero el tutor)
  if (DOM.formRegisterParent) {
    DOM.formRegisterParent.addEventListener('submit', (e) => {
      e.preventDefault();
      if (DOM.parentRegTerms && !DOM.parentRegTerms.checked) {
        alert("Por favor confirma que eres padre, madre o tutor legal responsable y acepta los términos del servicio.");
        return;
      }

      const fullName = (DOM.parentRegFullName ? DOM.parentRegFullName.value : '').trim();
      const phone = (DOM.parentRegPhone ? DOM.parentRegPhone.value : '').trim();
      const email = (DOM.parentRegEmail ? DOM.parentRegEmail.value : '').trim().toLowerCase();
      const address = (DOM.parentRegAddress ? DOM.parentRegAddress.value : '').trim();
      const password = (DOM.parentRegPassword ? DOM.parentRegPassword.value : '').trim();

      const selectedRelEl = document.querySelector('input[name="parentRelationship"]:checked');
      const relationship = selectedRelEl ? selectedRelEl.value : 'Tutor';

      if (!fullName) {
        alert("Por favor ingresa tu nombre completo.");
        return;
      }
      if (!phone) {
        alert("Por favor ingresa tu número de teléfono celular.");
        return;
      }
      if (!email || !email.includes('@')) {
        alert("Por favor ingresa un correo electrónico válido para enviarte tu código de verificación.");
        return;
      }

      // Validar duplicados antes de enviar código
      const users = DB.getUsers();
      const cleanPhoneDigits = phone.replace(/[-\s]/g, '');
      const existing = users.find(u =>
        (u.role === 'parent' || u.role === 'doctor') && (
          (u.email && u.email.toLowerCase() === email) ||
          (cleanPhoneDigits && u.phone && u.phone.replace(/[-\s]/g, '') === cleanPhoneDigits)
        )
      );

      if (existing) {
        alert("Ya existe una cuenta registrada con este correo o teléfono. Inicia sesión o recupera tu contraseña.");
        return;
      }

      // Generar código de 6 dígitos para verificación
      const code = generate6DigitCode();
      state.pendingEmailVerification = {
        role: 'parent',
        data: { fullName, relationship, phone, email, address, password },
        code,
        email
      };

      // Abrir modal de verificación
      if (DOM.txtEmailVerifyTarget) {
        DOM.txtEmailVerifyTarget.textContent = `Enviamos un código de 6 dígitos al correo: ${email}`;
      }
      if (DOM.txtSimulatedEmailCode) {
        DOM.txtSimulatedEmailCode.textContent = code;
      }
      if (DOM.inputEmailVerificationCode) {
        DOM.inputEmailVerificationCode.value = '';
      }
      if (DOM.emailVerifyError) {
        DOM.emailVerifyError.classList.add('hidden');
      }
      if (DOM.modalEmailVerification) {
        DOM.modalEmailVerification.classList.remove('hidden');
      }
    });
  }

  // Login de Papás
  if (DOM.formParentLogin) {
    DOM.formParentLogin.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = DB.loginParent(DOM.parentLoginPhoneOrName.value, DOM.parentLoginPassword.value);
      if (res.success) {
        applyUserSession(res.parent);
      } else {
        alert(res.error);
      }
    });
  }

  // Login del Niño (El niño no se registra él, solo inicia sesión)
  if (DOM.formLoginChild) {
    DOM.formLoginChild.addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        if ('speechSynthesis' in window) window.speechSynthesis.resume();
      } catch (err) {}
      const name = DOM.childLoginName.value;
      const pass = DOM.childLoginPassword.value;
      const res = DB.loginChild(name, pass);
      if (res.success) {
        const child = res.child;
        // Si es el primer ingreso del niño, preguntar cómo le gusta que le digan y elegir avatar
        if (!child.hasCompletedOnboarding || !child.nickname) {
          openChildOnboardingModal(child);
        } else {
          applyUserSession(child);
        }
      } else {
        alert(res.error);
      }
    });
  }

  // Onboarding Primer Ingreso del Niño (¿Cómo te gusta que te digan? + Avatar)
  if (DOM.formChildOnboarding) {
    DOM.formChildOnboarding.addEventListener('submit', (e) => {
      e.preventDefault();
      const nickname = (DOM.inputChildNickname.value || '').trim();
      if (!nickname) {
        alert("Por favor dinos cómo te gusta que te llamemos.");
        return;
      }
      const child = state.pendingOnboardingChild;
      if (!child) return;

      const chosenPhoto = (DOM.inputOnboardingSelectedPhoto && DOM.inputOnboardingSelectedPhoto.value) ? DOM.inputOnboardingSelectedPhoto.value : '1.png';
      const chosenCompanion = (DOM.inputOnboardingSelectedCompanion && DOM.inputOnboardingSelectedCompanion.value) ? DOM.inputOnboardingSelectedCompanion.value : 'bear';
      const updatedChild = DB.updateChildOnboarding(child.id, nickname, chosenPhoto, chosenCompanion);
      if (DOM.modalChildFirstTimeOnboarding) {
        DOM.modalChildFirstTimeOnboarding.classList.add('hidden');
      }
      triggerConfetti();
      applyUserSession(updatedChild || child);
    });
  }

  // Registrar a otro hijo desde el Portal Familiar
  if (DOM.btnParentAddNewChild && DOM.modalParentRegisterAnotherChild) {
    DOM.btnParentAddNewChild.addEventListener('click', () => {
      DOM.modalParentRegisterAnotherChild.classList.remove('hidden');
    });
  }
  if (DOM.btnCloseParentRegisterChild && DOM.modalParentRegisterAnotherChild) {
    DOM.btnCloseParentRegisterChild.addEventListener('click', () => {
      DOM.modalParentRegisterAnotherChild.classList.add('hidden');
    });
  }
  if (DOM.btnParentSOS && DOM.modalEmergencySOS) {
    DOM.btnParentSOS.addEventListener('click', () => {
      DOM.modalEmergencySOS.classList.remove('hidden');
    });
  }
  if (DOM.formParentRegisterAnotherChild) {
    DOM.formParentRegisterAnotherChild.addEventListener('submit', (e) => {
      e.preventDefault();
      const parent = state.currentUser;
      if (!parent || parent.role !== 'parent') return;

      const res = DB.registerChildByParent({
        parentId: parent.id,
        childName: DOM.anotherChildName.value,
        childBirthDate: DOM.anotherChildBirthDate.value,
        childPassword: DOM.anotherChildPassword.value
      });

      if (res.success) {
        alert(`✨ ¡${res.child.name} ha sido registrado(a) con éxito!\nClave Médica: ${res.child.pairingCode}\nContraseña: ${res.child.password}\n\nAl ingresar por primera vez, podrá elegir su propio avatar y cómo le gusta que le digan.`);
        DOM.modalParentRegisterAnotherChild.classList.add('hidden');
        DOM.formParentRegisterAnotherChild.reset();
        if (DOM.lblAnotherCalculatedAge) DOM.lblAnotherCalculatedAge.textContent = '';
        renderParentChildrenList();
      } else {
        alert(res.error);
      }
    });
  }

  // Sub-Pestañas Niño (Compatibilidad)
  if (DOM.btnChildTabLogin && DOM.btnChildTabRegister) {
    DOM.btnChildTabLogin.addEventListener('click', () => {
      DOM.btnChildTabLogin.className = "flex-1 py-1.5 rounded-lg bg-white text-indigo-900 shadow-xs transition-all";
      DOM.btnChildTabRegister.className = "flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 transition-all";
      if (DOM.formLoginChild) DOM.formLoginChild.classList.remove('hidden');
      if (DOM.formRegisterChild) DOM.formRegisterChild.classList.add('hidden');
    });

    DOM.btnChildTabRegister.addEventListener('click', () => {
      DOM.btnChildTabRegister.className = "flex-1 py-1.5 rounded-lg bg-white text-indigo-900 shadow-xs transition-all";
      DOM.btnChildTabLogin.className = "flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 transition-all";
      if (DOM.formRegisterChild) DOM.formRegisterChild.classList.remove('hidden');
      if (DOM.formLoginChild) DOM.formLoginChild.classList.add('hidden');
    });
  }

  // Login del Doctor
  DOM.formLoginDoctor.addEventListener('submit', (e) => {
    e.preventDefault();
    const user = DB.loginDoctor(DOM.docUsername.value, DOM.docPassword.value);
    if (user) {
      applyUserSession(user);
    } else {
      alert("Usuario o contraseña médica incorrectos.");
    }
  });

  // Sub-Pestañas Médico (Login vs Registro)
  if (DOM.btnDocTabLogin && DOM.btnDocTabRegister) {
    DOM.btnDocTabLogin.addEventListener('click', () => {
      DOM.btnDocTabLogin.className = "flex-1 py-1.5 rounded-lg bg-white text-indigo-900 shadow-xs transition-all";
      DOM.btnDocTabRegister.className = "flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 transition-all";
      DOM.formLoginDoctor.classList.remove('hidden');
      DOM.formRegisterDoctor.classList.add('hidden');
    });

    DOM.btnDocTabRegister.addEventListener('click', () => {
      DOM.btnDocTabRegister.className = "flex-1 py-1.5 rounded-lg bg-white text-indigo-900 shadow-xs transition-all";
      DOM.btnDocTabLogin.className = "flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 transition-all";
      DOM.formRegisterDoctor.classList.remove('hidden');
      DOM.formLoginDoctor.classList.add('hidden');
    });
  }

  // Registro de Nuevo Médico
  if (DOM.formRegisterDoctor) {
    DOM.formRegisterDoctor.addEventListener('submit', (e) => {
      e.preventDefault();
      if (DOM.regDocTerms && !DOM.regDocTerms.checked) {
        alert("Por favor acepta los Términos, Responsabilidad y Código Ético Médico para registrar tu cuenta.");
        return;
      }

      const name = (DOM.docRegName ? DOM.docRegName.value : '').trim();
      const cedula = (DOM.docRegCedula ? DOM.docRegCedula.value : '').trim();
      const hospital = (DOM.docRegHospital ? DOM.docRegHospital.value : '').trim();
      const username = (DOM.docRegUsername ? DOM.docRegUsername.value : '').trim().toLowerCase();
      const email = (DOM.docRegEmail ? DOM.docRegEmail.value : '').trim().toLowerCase();
      const password = (DOM.docRegPassword ? DOM.docRegPassword.value : '').trim();

      if (!email || !email.includes('@')) {
        alert("Por favor ingresa un correo electrónico institucional o profesional válido.");
        return;
      }

      const users = DB.getUsers();
      const existingUser = users.find(u => u.username && u.username.toLowerCase() === username);
      if (existingUser) {
        alert("Ese nombre de usuario ya está registrado. Por favor elige otro.");
        return;
      }
      const existingEmail = users.find(u => (u.email && u.email.toLowerCase() === email) || (u.username && u.username.toLowerCase() === email));
      if (existingEmail) {
        alert("Ese correo electrónico ya está registrado con otra cuenta.");
        return;
      }

      // Generar código de 6 dígitos
      const code = generate6DigitCode();
      state.pendingEmailVerification = {
        role: 'doctor',
        data: { name, cedula, hospital, username, email, password },
        code,
        email
      };

      // Abrir modal de verificación
      if (DOM.txtEmailVerifyTarget) {
        DOM.txtEmailVerifyTarget.textContent = `Enviamos un código de 6 dígitos a tu correo médico: ${email}`;
      }
      if (DOM.txtSimulatedEmailCode) {
        DOM.txtSimulatedEmailCode.textContent = code;
      }
      if (DOM.inputEmailVerificationCode) {
        DOM.inputEmailVerificationCode.value = '';
      }
      if (DOM.emailVerifyError) {
        DOM.emailVerifyError.classList.add('hidden');
      }
      if (DOM.modalEmailVerification) {
        DOM.modalEmailVerification.classList.remove('hidden');
      }
    });
  }

  // Cerrar Sesión
  DOM.btnLogout.addEventListener('click', () => {
    stopGuidedBreathingBiofeedback(true);
    DB.setCurrentUser(null);
    state.currentUser = null;
    state.activeChildForDoctor = null;
    state.groundingDeck = [];
    state.lastGroundingPromptIndex = -1;
    state.groundingStepInRound = 0;
    if (DOM.btnGroundingText) DOM.btnGroundingText.textContent = "Vamos a jugar";
    showView('auth');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  });

  DOM.btnLogoHome.addEventListener('click', () => {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.resume();
    } catch (err) {}
    if (state.currentUser) {
      applyUserSession(state.currentUser);
    } else {
      showView('auth');
    }
  });

  // Selector de Foto de Perfil del Niño (esquina superior izquierda junto a "Balú Calma")
  if (DOM.headerLogoBox) {
    DOM.headerLogoBox.addEventListener('click', (e) => {
      if (state.currentUser && state.currentUser.role === 'child') {
        e.stopPropagation();
        openChildProfilePhotoModal();
      }
    });
  }

  if (DOM.btnChildChangeAvatar) {
    DOM.btnChildChangeAvatar.addEventListener('click', () => {
      openChildProfilePhotoModal();
    });
  }

  if (DOM.btnClosePhotoPickerModal) {
    DOM.btnClosePhotoPickerModal.addEventListener('click', () => {
      if (DOM.modalSelectChildProfilePhoto) DOM.modalSelectChildProfilePhoto.classList.add('hidden');
    });
  }

  if (DOM.btnCancelPhotoPicker) {
    DOM.btnCancelPhotoPicker.addEventListener('click', () => {
      if (DOM.modalSelectChildProfilePhoto) DOM.modalSelectChildProfilePhoto.classList.add('hidden');
    });
  }

  if (DOM.btnSaveChildProfilePhoto) {
    DOM.btnSaveChildProfilePhoto.addEventListener('click', () => {
      const chosen = state.selectedPhotoInPicker || '1.png';
      if (state.currentUser && state.currentUser.role === 'child') {
        DB.updateChildProfilePhoto(state.currentUser.id, chosen);
        state.currentUser.profilePhoto = chosen;
        state.currentUser.avatar = chosen;
        updateHeaderProfilePhoto('child', chosen);
      }
      if (DOM.modalSelectChildProfilePhoto) {
        DOM.modalSelectChildProfilePhoto.classList.add('hidden');
      }
      triggerConfetti();
      const msg = "¡Que linda foto elegiste! Te ves genial";
      speakAvatar(msg, null, 'foto_perfil');
    });
  }

  // Selector de Compañero de Juegos Animado (5 animalitos)
  if (DOM.btnChildChangeCompanion) {
    DOM.btnChildChangeCompanion.addEventListener('click', () => {
      openChildCompanionModal();
    });
  }

  if (DOM.btnCloseCompanionPickerModal) {
    DOM.btnCloseCompanionPickerModal.addEventListener('click', () => {
      if (DOM.modalSelectChildCompanionAvatar) DOM.modalSelectChildCompanionAvatar.classList.add('hidden');
    });
  }

  if (DOM.btnCancelCompanionPicker) {
    DOM.btnCancelCompanionPicker.addEventListener('click', () => {
      if (DOM.modalSelectChildCompanionAvatar) DOM.modalSelectChildCompanionAvatar.classList.add('hidden');
    });
  }

  if (DOM.btnSaveChildCompanionAvatar) {
    DOM.btnSaveChildCompanionAvatar.addEventListener('click', () => {
      const chosen = state.selectedCompanionInPicker || 'bear';
      if (state.currentUser && state.currentUser.role === 'child') {
        DB.updateChildCompanionAvatar(state.currentUser.id, chosen);
        state.currentUser.companionAvatar = chosen;
        applyCompanionAvatar(chosen);
      }
      if (DOM.modalSelectChildCompanionAvatar) {
        DOM.modalSelectChildCompanionAvatar.classList.add('hidden');
      }
      const companionInfo = COMPANION_AVATARS.find(a => a.id === chosen) || COMPANION_AVATARS[0];
      triggerConfetti();
      const msg = `¡Hola! Ahora soy ${companionInfo.name} ${companionInfo.emoji}. ¡Vamos a jugar juntos!`;
      speakAvatar(msg, null, 'saludo');
    });
  }

  // Términos y Condiciones Pediátricos Modal
  if (DOM.linkTermsModal) {
    DOM.linkTermsModal.addEventListener('click', (e) => {
      e.preventDefault();
      if (DOM.modalTerms) DOM.modalTerms.classList.remove('hidden');
    });
  }
  if (DOM.btnCloseTermsModal) {
    DOM.btnCloseTermsModal.addEventListener('click', () => {
      if (DOM.modalTerms) DOM.modalTerms.classList.add('hidden');
      if (DOM.regChildTerms) DOM.regChildTerms.checked = true;
      if (DOM.parentRegTerms) DOM.parentRegTerms.checked = true;
    });
  }

  // Términos y Condiciones Médicos Modal
  if (DOM.linkTermsDocModal) {
    DOM.linkTermsDocModal.addEventListener('click', (e) => {
      e.preventDefault();
      if (DOM.modalDocTerms) DOM.modalDocTerms.classList.remove('hidden');
    });
  }

  if (DOM.btnCloseDocTermsModal) {
    DOM.btnCloseDocTermsModal.addEventListener('click', () => {
      if (DOM.modalDocTerms) DOM.modalDocTerms.classList.add('hidden');
      if (DOM.regDocTerms) DOM.regDocTerms.checked = true;
    });
  }

  if (DOM.btnOpenDocTermsFromPortal) {
    DOM.btnOpenDocTermsFromPortal.addEventListener('click', () => {
      if (DOM.modalDocTerms) DOM.modalDocTerms.classList.remove('hidden');
    });
  }

  if (DOM.btnFooterTermsChild) {
    DOM.btnFooterTermsChild.addEventListener('click', () => {
      if (DOM.modalTerms) DOM.modalTerms.classList.remove('hidden');
    });
  }

  if (DOM.btnFooterTermsDoc) {
    DOM.btnFooterTermsDoc.addEventListener('click', () => {
      if (DOM.modalDocTerms) DOM.modalDocTerms.classList.remove('hidden');
    });
  }

  if (DOM.modalDocTerms) {
    DOM.modalDocTerms.addEventListener('click', (e) => {
      if (e.target === DOM.modalDocTerms) DOM.modalDocTerms.classList.add('hidden');
    });
  }

  // =========================================================================
  // RECUPERACIÓN DE CONTRASEÑA DEL NIÑO (CON CORREO DEL TUTOR)
  // =========================================================================
  if (DOM.btnForgotChildPass) {
    DOM.btnForgotChildPass.addEventListener('click', () => {
      state.recoveredChildUser = null;
      state.pendingChildRecovery = null;
      if (DOM.recoverChildError) DOM.recoverChildError.classList.add('hidden');
      if (DOM.recoverChildCodeError) DOM.recoverChildCodeError.classList.add('hidden');
      if (DOM.recoverChildResult) DOM.recoverChildResult.classList.add('hidden');
      if (DOM.inputRecoverChildVerificationCode) DOM.inputRecoverChildVerificationCode.value = '';
      if (DOM.inputRecoverChildNewPass) DOM.inputRecoverChildNewPass.value = '';
      if (DOM.inputRecoverChildName) DOM.inputRecoverChildName.value = DOM.childLoginName ? DOM.childLoginName.value : '';
      if (DOM.inputRecoverChildPhoneOrCode) DOM.inputRecoverChildPhoneOrCode.value = '';
      if (DOM.modalRecoverChild) DOM.modalRecoverChild.classList.remove('hidden');
    });
  }

  if (DOM.btnCloseRecoverChild) {
    DOM.btnCloseRecoverChild.addEventListener('click', () => {
      if (DOM.modalRecoverChild) DOM.modalRecoverChild.classList.add('hidden');
    });
  }

  if (DOM.modalRecoverChild) {
    DOM.modalRecoverChild.addEventListener('click', (e) => {
      if (e.target === DOM.modalRecoverChild) DOM.modalRecoverChild.classList.add('hidden');
    });
  }

  if (DOM.btnAutofillChildCode) {
    DOM.btnAutofillChildCode.addEventListener('click', () => {
      if (state.pendingChildRecovery && state.pendingChildRecovery.code) {
        if (DOM.inputRecoverChildVerificationCode) DOM.inputRecoverChildVerificationCode.value = state.pendingChildRecovery.code;
      }
    });
  }

  if (DOM.formRecoverChildSearch) {
    DOM.formRecoverChildSearch.addEventListener('submit', (e) => {
      e.preventDefault();
      if (DOM.recoverChildError) DOM.recoverChildError.classList.add('hidden');
      if (DOM.recoverChildCodeError) DOM.recoverChildCodeError.classList.add('hidden');

      const name = DOM.inputRecoverChildName.value;
      const phoneOrEmailOrCode = DOM.inputRecoverChildPhoneOrCode.value;
      const child = DB.recoverChildAccount(name, phoneOrEmailOrCode);

      if (child) {
        state.recoveredChildUser = child;
        const code = generate6DigitCode();
        const parentEmail = child.parentEmail || 'correo del tutor registrado';
        state.pendingChildRecovery = { child, code, parentEmail };

        if (DOM.txtRecoverChildFoundName) DOM.txtRecoverChildFoundName.textContent = `${child.name} (${child.age} años)`;
        if (DOM.txtRecoverChildParentEmail) DOM.txtRecoverChildParentEmail.textContent = parentEmail;
        if (DOM.txtRecoverChildSimulatedCode) DOM.txtRecoverChildSimulatedCode.textContent = code;
        if (DOM.txtRecoverChildCurrentPass) DOM.txtRecoverChildCurrentPass.textContent = child.password ? '••••••' : '1234';
        if (DOM.inputRecoverChildVerificationCode) DOM.inputRecoverChildVerificationCode.value = '';
        if (DOM.inputRecoverChildNewPass) DOM.inputRecoverChildNewPass.value = '';
        if (DOM.recoverChildResult) DOM.recoverChildResult.classList.remove('hidden');
      } else {
        state.recoveredChildUser = null;
        state.pendingChildRecovery = null;
        if (DOM.recoverChildResult) DOM.recoverChildResult.classList.add('hidden');
        if (DOM.recoverChildError) {
          DOM.recoverChildError.textContent = "No encontramos ninguna cuenta con ese nombre y correo del tutor. Revisa que estén bien escritos.";
          DOM.recoverChildError.classList.remove('hidden');
        }
      }
    });
  }

  if (DOM.btnRecoverChildApplyAndLogin) {
    DOM.btnRecoverChildApplyAndLogin.addEventListener('click', () => {
      const child = state.recoveredChildUser;
      if (!child || !state.pendingChildRecovery) return;

      const enteredCode = (DOM.inputRecoverChildVerificationCode ? DOM.inputRecoverChildVerificationCode.value : '').trim();
      const newPass = (DOM.inputRecoverChildNewPass ? DOM.inputRecoverChildNewPass.value : '').trim();

      if (enteredCode !== state.pendingChildRecovery.code) {
        if (DOM.recoverChildCodeError) {
          DOM.recoverChildCodeError.textContent = "El código de verificación no coincide con el enviado al correo de tu tutor.";
          DOM.recoverChildCodeError.classList.remove('hidden');
        }
        return;
      }

      if (!newPass) {
        if (DOM.recoverChildCodeError) {
          DOM.recoverChildCodeError.textContent = "Por favor escribe tu nueva contraseña secreta.";
          DOM.recoverChildCodeError.classList.remove('hidden');
        }
        return;
      }

      DB.updateUserPassword(child.id, newPass);
      child.password = newPass;

      if (DOM.childLoginName) DOM.childLoginName.value = child.name;
      if (DOM.childLoginPassword) DOM.childLoginPassword.value = child.password;

      if (DOM.modalRecoverChild) DOM.modalRecoverChild.classList.add('hidden');
      alert(`🎉 ¡Contraseña actualizada exitosamente!\nBienvenido de vuelta a jugar con Balú.`);
      if (!child.hasCompletedOnboarding || !child.nickname) {
        openChildOnboardingModal(child);
      } else {
        applyUserSession(child);
      }
      state.pendingChildRecovery = null;
    });
  }

  // =========================================================================
  // RECUPERACIÓN DE CONTRASEÑA MÉDICA (POR CORREO ELECTRÓNICO)
  // =========================================================================
  if (DOM.btnForgotDocPass) {
    DOM.btnForgotDocPass.addEventListener('click', () => {
      state.recoveredDoctorUser = null;
      state.pendingDoctorRecovery = null;
      if (DOM.recoverDocError) DOM.recoverDocError.classList.add('hidden');
      if (DOM.recoverDocCodeError) DOM.recoverDocCodeError.classList.add('hidden');
      if (DOM.recoverDocResult) DOM.recoverDocResult.classList.add('hidden');
      if (DOM.inputRecoverDocVerificationCode) DOM.inputRecoverDocVerificationCode.value = '';
      if (DOM.inputRecoverDocNewPass) DOM.inputRecoverDocNewPass.value = '';
      if (DOM.inputRecoverDocUsername) DOM.inputRecoverDocUsername.value = DOM.docUsername ? DOM.docUsername.value : '';
      if (DOM.inputRecoverDocCedulaOrName) DOM.inputRecoverDocCedulaOrName.value = '';
      if (DOM.modalRecoverDoctor) DOM.modalRecoverDoctor.classList.remove('hidden');
    });
  }

  if (DOM.btnCloseRecoverDoctor) {
    DOM.btnCloseRecoverDoctor.addEventListener('click', () => {
      if (DOM.modalRecoverDoctor) DOM.modalRecoverDoctor.classList.add('hidden');
    });
  }

  if (DOM.modalRecoverDoctor) {
    DOM.modalRecoverDoctor.addEventListener('click', (e) => {
      if (e.target === DOM.modalRecoverDoctor) DOM.modalRecoverDoctor.classList.add('hidden');
    });
  }

  if (DOM.btnAutofillDocCode) {
    DOM.btnAutofillDocCode.addEventListener('click', () => {
      if (state.pendingDoctorRecovery && state.pendingDoctorRecovery.code) {
        if (DOM.inputRecoverDocVerificationCode) DOM.inputRecoverDocVerificationCode.value = state.pendingDoctorRecovery.code;
      }
    });
  }

  if (DOM.formRecoverDocSearch) {
    DOM.formRecoverDocSearch.addEventListener('submit', (e) => {
      e.preventDefault();
      if (DOM.recoverDocError) DOM.recoverDocError.classList.add('hidden');
      if (DOM.recoverDocCodeError) DOM.recoverDocCodeError.classList.add('hidden');

      const usernameOrEmail = DOM.inputRecoverDocUsername.value;
      const cedulaOrName = DOM.inputRecoverDocCedulaOrName.value;
      const doc = DB.recoverDoctorAccount(usernameOrEmail, cedulaOrName);

      if (doc) {
        state.recoveredDoctorUser = doc;
        const code = generate6DigitCode();
        const docEmail = doc.email || (doc.username.includes('@') ? doc.username : `${doc.username}@hospital.com`);
        state.pendingDoctorRecovery = { user: doc, code, email: docEmail };

        if (DOM.txtRecoverDocFoundName) DOM.txtRecoverDocFoundName.textContent = doc.name;
        if (DOM.txtRecoverDocFoundHospital) {
          const extra = doc.cedula ? `Cédula: ${doc.cedula} • ${doc.hospital || 'Especialista'}` : (doc.hospital || 'Especialista');
          DOM.txtRecoverDocFoundHospital.textContent = extra;
        }
        if (DOM.txtRecoverDocTargetEmail) DOM.txtRecoverDocTargetEmail.textContent = docEmail;
        if (DOM.txtRecoverDocSimulatedCode) DOM.txtRecoverDocSimulatedCode.textContent = code;
        if (DOM.txtRecoverDocCurrentPass) DOM.txtRecoverDocCurrentPass.textContent = doc.password ? '••••••' : '1234';
        if (DOM.inputRecoverDocVerificationCode) DOM.inputRecoverDocVerificationCode.value = '';
        if (DOM.inputRecoverDocNewPass) DOM.inputRecoverDocNewPass.value = '';
        if (DOM.recoverDocResult) DOM.recoverDocResult.classList.remove('hidden');
      } else {
        state.recoveredDoctorUser = null;
        state.pendingDoctorRecovery = null;
        if (DOM.recoverDocResult) DOM.recoverDocResult.classList.add('hidden');
        if (DOM.recoverDocError) {
          DOM.recoverDocError.textContent = "No se encontró ningún especialista con esos datos. Verifica tu correo médico o usuario.";
          DOM.recoverDocError.classList.remove('hidden');
        }
      }
    });
  }

  if (DOM.btnRecoverDocApplyAndLogin) {
    DOM.btnRecoverDocApplyAndLogin.addEventListener('click', () => {
      const doc = state.recoveredDoctorUser;
      if (!doc || !state.pendingDoctorRecovery) return;

      const enteredCode = (DOM.inputRecoverDocVerificationCode ? DOM.inputRecoverDocVerificationCode.value : '').trim();
      const newPass = (DOM.inputRecoverDocNewPass ? DOM.inputRecoverDocNewPass.value : '').trim();

      if (enteredCode !== state.pendingDoctorRecovery.code) {
        if (DOM.recoverDocCodeError) {
          DOM.recoverDocCodeError.textContent = "El código de verificación no coincide con el enviado a tu correo médico.";
          DOM.recoverDocCodeError.classList.remove('hidden');
        }
        return;
      }

      if (!newPass) {
        if (DOM.recoverDocCodeError) {
          DOM.recoverDocCodeError.textContent = "Por favor escribe tu nueva contraseña médica.";
          DOM.recoverDocCodeError.classList.remove('hidden');
        }
        return;
      }

      DB.updateUserPassword(doc.id, newPass);
      doc.password = newPass;

      if (DOM.docUsername) DOM.docUsername.value = doc.username;
      if (DOM.docPassword) DOM.docPassword.value = doc.password;

      if (DOM.modalRecoverDoctor) DOM.modalRecoverDoctor.classList.add('hidden');
      alert(`✅ ¡Contraseña médica actualizada con éxito!\nBienvenido(a), ${doc.name}.`);
      applyUserSession(doc);
      state.pendingDoctorRecovery = null;
    });
  }

  // =========================================================================
  // RECUPERACIÓN DE CONTRASEÑA DE TUTOR / PADRE / MADRE (POR CORREO)
  // =========================================================================
  if (DOM.btnForgotParentPass) {
    DOM.btnForgotParentPass.addEventListener('click', () => {
      state.pendingParentRecovery = null;
      if (DOM.recoverParentError) DOM.recoverParentError.classList.add('hidden');
      if (DOM.recoverParentStep2Error) DOM.recoverParentStep2Error.classList.add('hidden');
      if (DOM.formRecoverParentStep1) DOM.formRecoverParentStep1.classList.remove('hidden');
      if (DOM.containerRecoverParentStep2) DOM.containerRecoverParentStep2.classList.add('hidden');
      if (DOM.inputRecoverParentEmail) DOM.inputRecoverParentEmail.value = '';
      if (DOM.inputRecoverParentCode) DOM.inputRecoverParentCode.value = '';
      if (DOM.inputRecoverParentNewPass) DOM.inputRecoverParentNewPass.value = '';
      if (DOM.modalRecoverParent) DOM.modalRecoverParent.classList.remove('hidden');
    });
  }

  if (DOM.btnCloseRecoverParent) {
    DOM.btnCloseRecoverParent.addEventListener('click', () => {
      if (DOM.modalRecoverParent) DOM.modalRecoverParent.classList.add('hidden');
    });
  }

  if (DOM.modalRecoverParent) {
    DOM.modalRecoverParent.addEventListener('click', (e) => {
      if (e.target === DOM.modalRecoverParent) DOM.modalRecoverParent.classList.add('hidden');
    });
  }

  if (DOM.formRecoverParentStep1) {
    DOM.formRecoverParentStep1.addEventListener('submit', (e) => {
      e.preventDefault();
      if (DOM.recoverParentError) DOM.recoverParentError.classList.add('hidden');

      const email = (DOM.inputRecoverParentEmail ? DOM.inputRecoverParentEmail.value : '').trim();
      const parent = DB.recoverParentAccount(email);

      if (parent) {
        const code = generate6DigitCode();
        state.pendingParentRecovery = { user: parent, code, email: parent.email || email };
        if (DOM.txtRecoverParentTargetEmail) DOM.txtRecoverParentTargetEmail.textContent = parent.email || email;
        if (DOM.txtRecoverParentSimulatedCode) DOM.txtRecoverParentSimulatedCode.textContent = code;
        if (DOM.inputRecoverParentCode) DOM.inputRecoverParentCode.value = '';
        if (DOM.inputRecoverParentNewPass) DOM.inputRecoverParentNewPass.value = '';
        if (DOM.formRecoverParentStep1) DOM.formRecoverParentStep1.classList.add('hidden');
        if (DOM.containerRecoverParentStep2) DOM.containerRecoverParentStep2.classList.remove('hidden');
      } else {
        state.pendingParentRecovery = null;
        if (DOM.recoverParentError) {
          DOM.recoverParentError.textContent = "No encontramos ninguna cuenta de tutor registrada con ese correo electrónico. Verifica que esté bien escrito.";
          DOM.recoverParentError.classList.remove('hidden');
        }
      }
    });
  }

  if (DOM.btnAutofillParentCode) {
    DOM.btnAutofillParentCode.addEventListener('click', () => {
      if (state.pendingParentRecovery && state.pendingParentRecovery.code) {
        if (DOM.inputRecoverParentCode) DOM.inputRecoverParentCode.value = state.pendingParentRecovery.code;
      }
    });
  }

  if (DOM.formRecoverParentStep2) {
    DOM.formRecoverParentStep2.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.pendingParentRecovery) return;

      const enteredCode = (DOM.inputRecoverParentCode ? DOM.inputRecoverParentCode.value : '').trim();
      const newPass = (DOM.inputRecoverParentNewPass ? DOM.inputRecoverParentNewPass.value : '').trim();

      if (enteredCode !== state.pendingParentRecovery.code) {
        if (DOM.recoverParentStep2Error) {
          DOM.recoverParentStep2Error.textContent = "El código de verificación no coincide. Revisa el código recibido.";
          DOM.recoverParentStep2Error.classList.remove('hidden');
        }
        return;
      }

      if (!newPass) {
        if (DOM.recoverParentStep2Error) {
          DOM.recoverParentStep2Error.textContent = "Por favor escribe tu nueva contraseña.";
          DOM.recoverParentStep2Error.classList.remove('hidden');
        }
        return;
      }

      const parent = state.pendingParentRecovery.user;
      DB.updateUserPassword(parent.id, newPass);
      parent.password = newPass;

      if (DOM.modalRecoverParent) DOM.modalRecoverParent.classList.add('hidden');
      alert(`✅ ¡Contraseña de tutor actualizada con éxito!\nHas iniciado sesión como ${parent.fullName || parent.name}.`);
      applyUserSession(parent);
      state.pendingParentRecovery = null;
    });
  }

  // =========================================================================
  // MODAL DE VERIFICACIÓN DE CORREO ELECTRÓNICO (REGISTRO TUTOR Y MÉDICO)
  // =========================================================================
  if (DOM.btnCloseEmailVerification) {
    DOM.btnCloseEmailVerification.addEventListener('click', () => {
      if (DOM.modalEmailVerification) DOM.modalEmailVerification.classList.add('hidden');
      state.pendingEmailVerification = null;
    });
  }

  if (DOM.btnCancelEmailVerification) {
    DOM.btnCancelEmailVerification.addEventListener('click', () => {
      if (DOM.modalEmailVerification) DOM.modalEmailVerification.classList.add('hidden');
      state.pendingEmailVerification = null;
    });
  }

  if (DOM.btnAutofillEmailCode) {
    DOM.btnAutofillEmailCode.addEventListener('click', () => {
      if (state.pendingEmailVerification && state.pendingEmailVerification.code) {
        if (DOM.inputEmailVerificationCode) DOM.inputEmailVerificationCode.value = state.pendingEmailVerification.code;
      }
    });
  }

  if (DOM.btnResendEmailCode) {
    DOM.btnResendEmailCode.addEventListener('click', () => {
      if (state.pendingEmailVerification) {
        const newCode = generate6DigitCode();
        state.pendingEmailVerification.code = newCode;
        if (DOM.txtSimulatedEmailCode) DOM.txtSimulatedEmailCode.textContent = newCode;
        if (DOM.emailVerifyError) DOM.emailVerifyError.classList.add('hidden');
        alert(`📫 Hemos reenviado un nuevo código de 6 dígitos a: ${state.pendingEmailVerification.email}`);
      }
    });
  }

  if (DOM.formEmailVerification) {
    DOM.formEmailVerification.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.pendingEmailVerification) return;

      const enteredCode = (DOM.inputEmailVerificationCode ? DOM.inputEmailVerificationCode.value : '').trim();
      if (enteredCode !== state.pendingEmailVerification.code) {
        if (DOM.emailVerifyError) {
          DOM.emailVerifyError.textContent = "El código ingresado es incorrecto. Verifica el código de 6 dígitos recibido en tu bandeja.";
          DOM.emailVerifyError.classList.remove('hidden');
        }
        return;
      }

      // Código verificado exitosamente
      const pending = state.pendingEmailVerification;
      if (DOM.modalEmailVerification) DOM.modalEmailVerification.classList.add('hidden');
      state.pendingEmailVerification = null;

      if (pending.role === 'parent') {
        const res = DB.registerParent(pending.data);
        if (res.success) {
          alert(`🎉 ¡Cuenta creada y correo verificado con éxito!\n\nTutor: ${res.parent.fullName}\nCorreo: ${res.parent.email}\nTeléfono: ${res.parent.phone}\n\nAhora registra a tu hijo(a) para vincularlo a tu cuenta y que pueda jugar con Balú.`);
          applyUserSession(res.parent);
          if (DOM.modalParentRegisterAnotherChild) {
            DOM.modalParentRegisterAnotherChild.classList.remove('hidden');
          }
        } else {
          alert(res.error);
        }
      } else if (pending.role === 'doctor') {
        const res = DB.registerDoctor(pending.data.name, pending.data.cedula, pending.data.hospital, pending.data.username, pending.data.email, pending.data.password);
        if (res.success) {
          alert(`¡Bienvenido(a), ${res.doctor.name}!\nTu cuenta médica y correo profesional han sido verificados exitosamente.`);
          applyUserSession(res.doctor);
        } else {
          alert(res.error);
        }
      }
    });
  }

  // Modal de Clave Única del Niño
  if (DOM.btnOpenChildKey) DOM.btnOpenChildKey.addEventListener('click', showChildKeyModal);
  if (DOM.btnChildShowKey) DOM.btnChildShowKey.addEventListener('click', showChildKeyModal);
  if (DOM.btnCloseChildKey) DOM.btnCloseChildKey.addEventListener('click', () => DOM.modalChildKey.classList.add('hidden'));
  if (DOM.btnDismissChildKey) DOM.btnDismissChildKey.addEventListener('click', () => DOM.modalChildKey.classList.add('hidden'));

  // Modal de Chat Familiar Interno (tipo WhatsApp dentro de la aplicación)
  if (DOM.btnChildSOS) DOM.btnChildSOS.addEventListener('click', () => openFamilyChatModal());
  if (DOM.btnParentSOS) DOM.btnParentSOS.addEventListener('click', () => openFamilyChatModal());
  if (DOM.btnFooterEmergency) DOM.btnFooterEmergency.addEventListener('click', () => openFamilyChatModal());
  if (DOM.btnCloseEmergencySOS) DOM.btnCloseEmergencySOS.addEventListener('click', closeFamilyChatModal);
  if (DOM.btnDismissEmergencySOS) DOM.btnDismissEmergencySOS.addEventListener('click', closeFamilyChatModal);
  if (DOM.modalEmergencySOS) {
    DOM.modalEmergencySOS.addEventListener('click', (e) => {
      if (e.target === DOM.modalEmergencySOS) closeFamilyChatModal();
    });
  }
  if (DOM.formFamilyChat) {
    DOM.formFamilyChat.addEventListener('submit', (e) => {
      e.preventDefault();
      sendFamilyChatMessage();
    });
  }

  // Modal para escribir Nota Post-It de Papá para el Osito Balú
  if (DOM.btnCloseEditPostIt) DOM.btnCloseEditPostIt.addEventListener('click', closePostItModal);
  if (DOM.btnCancelEditPostIt) DOM.btnCancelEditPostIt.addEventListener('click', closePostItModal);
  if (DOM.modalEditPostIt) {
    DOM.modalEditPostIt.addEventListener('click', (e) => {
      if (e.target === DOM.modalEditPostIt) closePostItModal();
    });
  }
  if (DOM.inputPostItText && DOM.lblPostItCharCount) {
    DOM.inputPostItText.addEventListener('input', (e) => {
      DOM.lblPostItCharCount.textContent = `${e.target.value.length}/120`;
    });
  }
  document.querySelectorAll('.btn-postit-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (DOM.inputPostItText) {
        DOM.inputPostItText.value = chip.textContent.trim().replace(/^[^\w¡¿]+/, '').trim();
        if (DOM.lblPostItCharCount) DOM.lblPostItCharCount.textContent = `${DOM.inputPostItText.value.length}/120`;
      }
    });
  });
  if (DOM.formEditPostIt) {
    DOM.formEditPostIt.addEventListener('submit', (e) => {
      e.preventDefault();
      const childId = state.activePostItChildId;
      if (!childId) return;

      const text = DOM.inputPostItText ? DOM.inputPostItText.value.trim() : '';
      if (!text) {
        alert("Por favor escribe una nota cariñosa para tu hijo(a).");
        return;
      }

      let authorName = 'Papá/Mamá';
      if (state.currentUser && state.currentUser.role === 'parent') {
        const rel = state.currentUser.relationship || 'Papá/Mamá';
        const name = (state.currentUser.fullName || state.currentUser.name || '').split(' ')[0];
        authorName = name ? `${rel} (${name})` : rel;
      }

      DB.savePostIt(childId, text, authorName);
      closePostItModal();

      if (state.currentUser && state.currentUser.role === 'child') {
        renderPostIt(state.currentUser);
        const msg = "Te han dejado un nuevo mensaje. Ve a revisar lo antes posible, ¡puede que sea urgente!";
        speakAvatar(msg, null, 'nuevo_mensaje');
      }
      if (state.currentUser && state.currentUser.role === 'parent') {
        renderParentChildrenList();
      }

      alert("✨ ¡Nota Post-it pegada con éxito a un lado del osito Balú!");
    });
  }

  // Modal Concatenar Doctor (Exclusivamente con Clave)
  DOM.btnOpenPairModal.addEventListener('click', () => {
    if (DOM.inputPairCode) DOM.inputPairCode.value = '';
    if (DOM.inputPairChildName) DOM.inputPairChildName.value = '';
    if (DOM.inputPairChildAge) DOM.inputPairChildAge.value = '';
    DOM.modalDoctorPair.classList.remove('hidden');
    setTimeout(() => {
      if (DOM.inputPairCode) DOM.inputPairCode.focus();
    }, 150);
  });

  if (DOM.btnCloseDoctorPair) {
    DOM.btnCloseDoctorPair.addEventListener('click', () => DOM.modalDoctorPair.classList.add('hidden'));
  }
  if (DOM.btnCancelDoctorPair) {
    DOM.btnCancelDoctorPair.addEventListener('click', () => DOM.modalDoctorPair.classList.add('hidden'));
  }

  // Vincular con Clave
  DOM.btnSubmitPair.addEventListener('click', () => {
    const code = DOM.inputPairCode.value;
    processPairingCode(code);
  });

  // Guardar Notas Clínicas
  DOM.btnSaveNotes.addEventListener('click', () => {
    if (!state.activeChildForDoctor) return;
    DB.saveNotes(state.activeChildForDoctor.id, DOM.txtClinicalNotes.value);
    DOM.lblNotesSaved.classList.remove('hidden');
    setTimeout(() => DOM.lblNotesSaved.classList.add('hidden'), 2500);
  });

  // Copia de Seguridad y Respaldo de Datos Clínicos (Exportar e Importar)
  if (DOM.btnExportBackup) {
    DOM.btnExportBackup.addEventListener('click', () => {
      DB.exportBackup();
    });
  }

  if (DOM.btnImportBackup && DOM.fileInputBackup) {
    DOM.btnImportBackup.addEventListener('click', () => {
      DOM.fileInputBackup.value = '';
      DOM.fileInputBackup.click();
    });

    DOM.fileInputBackup.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const res = DB.importBackup(event.target.result);
        if (res.success) {
          alert(`🎉 ¡Excelente! Se restauró la copia de seguridad correctamente (${res.count} usuarios y sus expedientes cargados).`);
          loadDoctorDashboard();
        } else {
          alert(`❌ Error al restaurar el respaldo: ${res.error}`);
        }
      };
      reader.readAsText(file);
    });
  }

  // Búsqueda de pacientes en el dashboard médico
  DOM.inputSearchPatient.addEventListener('input', (e) => {
    renderDoctorPatientList(e.target.value);
  });

  // Selector de Sesiones Históricas del Paciente
  DOM.selectPatientSession.addEventListener('change', (e) => {
    const sessionId = e.target.value;
    if (!state.activeChildForDoctor || !sessionId) return;
    const sessions = DB.getSessions(state.activeChildForDoctor.id);
    const selected = sessions.find(s => s.id === sessionId);
    if (selected) {
      displaySessionTelemetry(selected);
    }
  });

  // Botón Grounding (Avanza pregunta de Balú)
  DOM.btnGrounding.addEventListener('click', () => {
    nextGroundingQuestion();
  });

  // Botón "Cuéntame" (Grabar voz del niño)
  DOM.btnRecord.addEventListener('click', () => {
    if (!state.isRecording) {
      startRecording();
    } else {
      stopRecording();
    }
  });
DOM.btnStartCalibration.addEventListener('click', () => {
  if (DOM.btnStartCalibration.textContent === "Finalizar") {
    DOM.voiceCalibrationModal.classList.add('hidden');
    return;
  }

  startCalibration();
});

DOM.btnCancelCalibration.addEventListener('click', () => {
  clearInterval(calibrationTimerInterval);

  if (calibrationRecorder &&
      calibrationRecorder.state === "recording") {
    calibrationRecorder.stop();
  }

  if (calibrationStream) {
    calibrationStream.getTracks().forEach(track => track.stop());
    calibrationStream = null;
  }

  DOM.voiceCalibrationModal.classList.add('hidden');
});
  // Botón "Parar juego" (Detiene la actividad guiada de respiración en cualquier momento)
  if (DOM.btnStopBreathingGame) {
    DOM.btnStopBreathingGame.addEventListener('click', () => {
      stopGuidedBreathingBiofeedback(false);
    });
  }

  // Repetir voz o tocar Balú (Prioriza siempre el audio real de ElevenLabs)
  DOM.btnReplayVoice.addEventListener('click', () => {
    speakAvatar(state.lastSpokenText || DOM.avatarDialogue.textContent, null, state.lastAudioKey || 'saludo');
  });
  DOM.avatarContainer.addEventListener('click', () => {
    if (DOM.bearSvg && DOM.bearSvg.classList.contains('avatar-inflated') && !state.isBreathingActive) {
      startGuidedBreathingBiofeedback();
    }
    speakAvatar(state.lastSpokenText || DOM.avatarDialogue.textContent, null, state.lastAudioKey || 'saludo');
  });

  // Grabación directa desde el micrófono de celulares (HTML5 Capture)
  if (DOM.mobileAudioCapture) {
    DOM.mobileAudioCapture.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        handleMobileAudioFile(file);
      }
    });
  }

  // Modal de ayuda de micrófono en celular
  if (DOM.btnHelpMobileMic) {
    DOM.btnHelpMobileMic.addEventListener('click', () => {
      if (DOM.txtMobileHelpUrl) {
        DOM.txtMobileHelpUrl.textContent = window.location.origin;
      }
      if (DOM.modalMobileMicHelp) DOM.modalMobileMicHelp.classList.remove('hidden');
    });
  }
  if (DOM.btnCloseMobileMicHelp) {
    DOM.btnCloseMobileMicHelp.addEventListener('click', () => {
      if (DOM.modalMobileMicHelp) DOM.modalMobileMicHelp.classList.add('hidden');
    });
  }
  if (DOM.btnDismissMobileMicHelp) {
    DOM.btnDismissMobileMicHelp.addEventListener('click', () => {
      if (DOM.modalMobileMicHelp) DOM.modalMobileMicHelp.classList.add('hidden');
    });
  }

  // Agendar Citas Médicas y Recordatorios
  if (DOM.formScheduleAppointment) {
    DOM.formScheduleAppointment.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.activeChildForDoctor) {
        alert("Por favor selecciona primero un paciente de la lista de la izquierda.");
        return;
      }

      const date = DOM.inputApptDate.value;
      const time = DOM.inputApptTime.value;
      const type = DOM.inputApptType.value;
      const notes = DOM.inputApptNotes.value ? DOM.inputApptNotes.value.trim() : '';
      const doctorName = state.currentUser ? (state.currentUser.name || state.currentUser.username) : 'Médico Pediatra';

      if (!date || !time) {
        alert("Por favor ingresa la fecha y la hora para la cita.");
        return;
      }

      const apptData = {
        date,
        time,
        type,
        notes,
        doctorName,
        scheduledAt: new Date().toLocaleString('es-MX'),
        notifiedToChild: false
      };

      DB.saveAppointment(state.activeChildForDoctor, apptData);
      renderDoctorAppointment(state.activeChildForDoctor);

      // Si la interfaz del niño o de los padres está en la misma pantalla, actualizar inmediatamente
      if (DOM.childAppointmentBanner) {
        renderChildAppointment(state.activeChildForDoctor);
      }
      if (state.currentUser && state.currentUser.role === 'parent') {
        renderParentChildrenList();
      }

      // Notificar al niño si está en sesión activa
      if (state.currentUser && state.currentUser.role === 'child' && (state.currentUser.id === state.activeChildForDoctor.id || state.currentUser.pairingCode === state.activeChildForDoctor.pairingCode)) {
        const msg = "¡Tienes una nueva cita! ve a revisar que día y hora";
        speakAvatar(msg, null, 'cita');
      }

      if (DOM.lblAppointmentSaved) {
        DOM.lblAppointmentSaved.classList.remove('hidden');
        setTimeout(() => DOM.lblAppointmentSaved.classList.add('hidden'), 2500);
      }
    });
  }

  if (DOM.btnCancelAppointment) {
    DOM.btnCancelAppointment.addEventListener('click', () => {
      if (!state.activeChildForDoctor) return;
      const child = state.activeChildForDoctor;
      const confirmCancel = confirm(`¿Estás seguro de cancelar la cita programada con ${child.name}?`);
      if (confirmCancel) {
        DB.cancelAppointment(child);
        renderDoctorAppointment(child);
        if (DOM.childAppointmentBanner) {
          renderChildAppointment(child);
        }
        if (state.currentUser && state.currentUser.role === 'parent') {
          renderParentChildrenList();
        }
      }
    });
  }

  if (DOM.btnRemindChildAppt) {
    DOM.btnRemindChildAppt.addEventListener('click', (e) => {
      if (e) e.stopPropagation();
      const child = state.currentUser;
      if (!child || child.role !== 'child') return;
      const appt = DB.getAppointment(child);
      if (appt) {
        const msg = "¡Tienes una nueva cita! ve a revisar que día y hora";
        speakAvatar(msg, null, 'cita');
      }
    });
  }

  // Toggle Sonido
  DOM.btnSoundToggle.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    DOM.btnSoundToggle.textContent = state.soundEnabled ? '🔊' : '🔇';
    DOM.btnSoundToggle.classList.toggle('bg-red-50', !state.soundEnabled);
    if (!state.soundEnabled) window.speechSynthesis.cancel();
  });

  // Sincronización en vivo entre pestañas/ventanas abiertas (Cross-Tab Live Sync)
  window.addEventListener('storage', (e) => {
    if (e.key === DB.KEYS.APPOINTMENTS) {
      if (state.currentUser && state.currentUser.role === 'child') {
        renderChildAppointment(state.currentUser);
        const appt = DB.getAppointment(state.currentUser);
        if (appt && appt.notifiedToChild !== true) {
          appt.notifiedToChild = true;
          DB.saveAppointment(state.currentUser, appt);
          const msg = "¡Tienes una nueva cita! ve a revisar que día y hora";
          speakAvatar(msg, null, 'cita');
        }
      }
      if (state.currentUser && state.currentUser.role === 'parent') {
        renderParentChildrenList();
      }
      if (state.currentUser && state.currentUser.role === 'doctor' && state.activeChildForDoctor) {
        renderDoctorAppointment(state.activeChildForDoctor);
      }
    }
    if (e.key === DB.KEYS.POST_ITS) {
      if (state.currentUser && state.currentUser.role === 'child') {
        renderPostIt(state.currentUser);
        const postIt = DB.getPostIt(state.currentUser);
        if (postIt && postIt.notifiedToChild !== true) {
          postIt.notifiedToChild = true;
          DB.savePostIt(state.currentUser, postIt.text, postIt.author);
          const msg = "Te han dejado un nuevo mensaje. Ve a revisar lo antes posible, ¡puede que sea urgente!";
          speakAvatar(msg, null, 'nuevo_mensaje');
        }
      }
      if (state.currentUser && state.currentUser.role === 'parent') {
        renderParentChildrenList();
      }
    }
    if (e.key === DB.KEYS.CHAT_MESSAGES) {
      if (DOM.modalEmergencySOS && !DOM.modalEmergencySOS.classList.contains('hidden')) {
        renderFamilyChat();
      }
      if (state.currentUser && state.currentUser.role === 'child') {
        const msgs = DB.getChatMessages(state.currentUser.id);
        if (msgs && msgs.length > 0) {
          const lastMsg = msgs[msgs.length - 1];
          if (lastMsg && lastMsg.senderRole === 'parent' && lastMsg.notifiedToChild !== true) {
            lastMsg.notifiedToChild = true;
            try {
              const all = JSON.parse(localStorage.getItem(DB.KEYS.CHAT_MESSAGES) || '{}');
              const arr = all[state.currentUser.id] || all[state.currentUser.pairingCode];
              if (arr) {
                const target = arr.find(m => m.id === lastMsg.id);
                if (target) target.notifiedToChild = true;
                localStorage.setItem(DB.KEYS.CHAT_MESSAGES, JSON.stringify(all));
              }
            } catch (err) {}
            const msg = "Te han dejado un nuevo mensaje. Ve a revisar lo antes posible, ¡puede que sea urgente!";
            speakAvatar(msg, null, 'nuevo_mensaje');
          }
        }
      }
    }
  });
}

// ============================================================================
// GESTIÓN DE CITAS Y TELECONSULTAS PEDIÁTRICAS (MÉDICO Y NIÑO)
// ============================================================================
function formatAppointmentHuman(dateStr, timeStr) {
  if (!dateStr) return '';
  let year, month, day;

  if (dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      year = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10) - 1;
      day = parseInt(parts[2], 10);
    }
  } else if (dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        day = parseInt(parts[2], 10);
      } else {
        day = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        year = parseInt(parts[2], 10);
      }
    }
  }

  if (isNaN(year) || isNaN(month) || isNaN(day)) {
    return `${dateStr} a las ${timeStr || ''}`.trim();
  }

  const dateObj = new Date(year, month, day);
  const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  const diaNombre = diasSemana[dateObj.getDay()] || '';
  const mesNombre = meses[dateObj.getMonth()] || '';

  let horaFormateada = timeStr || '';
  if (timeStr && timeStr.includes(':')) {
    const timeParts = timeStr.split(':');
    const h = parseInt(timeParts[0], 10);
    const m = parseInt(timeParts[1], 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    horaFormateada = `${h12}:${m < 10 ? '0' + m : m} ${ampm}`;
  }

  return `${diaNombre} ${day} de ${mesNombre} a las ${horaFormateada}`;
}

function renderChildAppointment(childIdentifier) {
  if (!DOM.childAppointmentBanner) return;
  const child = childIdentifier || state.currentUser;
  const appt = DB.getAppointment(child);

  if (appt) {
    const formatted = formatAppointmentHuman(appt.date, appt.time);
    DOM.txtChildApptDateTime.textContent = formatted || `${appt.date} ${appt.time}`;
    DOM.txtChildApptModality.textContent = appt.type || 'Teleconsulta con Balú';
    DOM.txtChildApptDoctor.textContent = `Con ${appt.doctorName || 'tu médico especialista'} • ¡Balú te estará esperando!`;
    DOM.badgeChildApptStatus.textContent = "Tu Próxima Cita";
    DOM.badgeChildApptStatus.className = "text-[10px] font-black uppercase tracking-wider text-teal-800 bg-teal-200/70 px-2 py-0.5 rounded-md";

    if (appt.notes && appt.notes.trim()) {
      DOM.txtChildApptNotes.textContent = `💡 Indicación médica: ${appt.notes}`;
      DOM.txtChildApptNotes.classList.remove('hidden');
    } else {
      DOM.txtChildApptNotes.classList.add('hidden');
    }

    if (DOM.btnRemindChildAppt) DOM.btnRemindChildAppt.classList.remove('hidden');
  } else {
    DOM.badgeChildApptStatus.textContent = "Sin Citas Pendientes";
    DOM.badgeChildApptStatus.className = "text-[10px] font-black uppercase tracking-wider text-slate-600 bg-slate-200 px-2 py-0.5 rounded-md";
    DOM.txtChildApptModality.textContent = "Consulta con tu médico";
    DOM.txtChildApptDateTime.textContent = "Aún no tienes una cita agendada";
    DOM.txtChildApptDoctor.textContent = "Tu doctor programará tu próxima sesión aquí. ¡Diviértete jugando con Balú!";
    DOM.txtChildApptNotes.classList.add('hidden');
    if (DOM.btnRemindChildAppt) DOM.btnRemindChildAppt.classList.add('hidden');
  }

  if (DOM.childAppointmentBanner && !DOM.childAppointmentBanner._hasVoiceListener) {
    DOM.childAppointmentBanner._hasVoiceListener = true;
    DOM.childAppointmentBanner.addEventListener('click', () => {
      const currentAppt = DB.getAppointment(state.currentUser);
      if (currentAppt) {
        const msg = "¡Tienes una nueva cita! ve a revisar que día y hora";
        speakAvatar(msg, null, 'cita');
      }
    });
  }
}

function renderDoctorAppointment(childIdentifier) {
  if (!DOM.boxCurrentPatientAppointment) return;
  const appt = DB.getAppointment(childIdentifier);

  if (appt) {
    const formattedDate = formatAppointmentHuman(appt.date, appt.time);
    DOM.txtCurrentApptTitle.textContent = `📅 Próxima Cita: ${formattedDate}`;
    const notesTxt = appt.notes ? ` • Indicación: ${appt.notes}` : '';
    DOM.txtCurrentApptDetails.textContent = `Modalidad: ${appt.type}${notesTxt} (Agendada por ${appt.doctorName || 'Médico'})`;
    DOM.btnCancelAppointment.classList.remove('hidden');

    if (DOM.inputApptDate) DOM.inputApptDate.value = appt.date || '';
    if (DOM.inputApptTime) DOM.inputApptTime.value = appt.time || '';
    if (DOM.inputApptType && appt.type) DOM.inputApptType.value = appt.type;
    if (DOM.inputApptNotes) DOM.inputApptNotes.value = appt.notes || '';
  } else {
    DOM.txtCurrentApptTitle.textContent = "📅 Sin cita programada";
    DOM.txtCurrentApptDetails.textContent = "Selecciona una fecha y hora abajo para agendar la siguiente consulta con este paciente.";
    DOM.btnCancelAppointment.classList.add('hidden');

    if (DOM.inputApptDate) {
      const tomorrow = new Date(Date.now() + 86400000);
      DOM.inputApptDate.value = tomorrow.toISOString().slice(0, 10);
    }
    if (DOM.inputApptTime) DOM.inputApptTime.value = "16:00";
    if (DOM.inputApptNotes) DOM.inputApptNotes.value = "";
  }
}

// ============================================================================
// MODAL DE CLAVE ÚNICA PARA EL NIÑO
// ============================================================================
function showChildKeyModal() {
  if (!state.currentUser || state.currentUser.role !== 'child') return;
  const pairingCode = state.currentUser.pairingCode || 'BALU-0000';
  if (DOM.txtPairingCode) DOM.txtPairingCode.textContent = pairingCode;
  if (DOM.childBadgeKey) DOM.childBadgeKey.textContent = pairingCode;
  if (DOM.modalChildKey) DOM.modalChildKey.classList.remove('hidden');
}

// ============================================================================
// NOTA POST-IT PEGADA CON CINTA JUNTO AL OSITO BALÚ
// ============================================================================
function renderPostIt(childIdentifier) {
  if (!DOM.containerPostItChild) return;
  const child = childIdentifier || state.currentUser;
  const postIt = DB.getPostIt(child);

  if (postIt && postIt.text) {
    if (DOM.postItMessageText) {
      DOM.postItMessageText.textContent = `"${postIt.text}"`;
    }
    if (DOM.postItAuthorTitle) {
      DOM.postItAuthorTitle.textContent = `Recadito de ${postIt.author || 'Papá/Mamá'}`;
    }
    if (DOM.postItSignature) {
      DOM.postItSignature.textContent = `Con amor, ${postIt.author || 'tu familia'} ❤️`;
    }
    if (DOM.postItDate) {
      DOM.postItDate.textContent = postIt.date || 'Hoy';
    }
    DOM.containerPostItChild.classList.remove('hidden');
  } else {
    // Nota cariñosa predeterminada
    const defaultAuthor = (child && child.parentRelationship) || 'Papá/Mamá';
    if (DOM.postItMessageText) {
      DOM.postItMessageText.textContent = '"¡Te quiero mucho! Estoy muy orgulloso de ti. Recuerda respirar con calma junto a Balú."';
    }
    if (DOM.postItAuthorTitle) {
      DOM.postItAuthorTitle.textContent = `Recadito de ${defaultAuthor}`;
    }
    if (DOM.postItSignature) {
      DOM.postItSignature.textContent = 'Con amor, tu familia ❤️';
    }
    if (DOM.postItDate) {
      DOM.postItDate.textContent = 'Hoy';
    }
    DOM.containerPostItChild.classList.remove('hidden');
  }

  if (DOM.containerPostItChild && !DOM.containerPostItChild._hasVoiceListener) {
    DOM.containerPostItChild._hasVoiceListener = true;
    DOM.containerPostItChild.addEventListener('click', () => {
      const msg = "Te han dejado un nuevo mensaje. Ve a revisar lo antes posible, ¡puede que sea urgente!";
      speakAvatar(msg, null, 'nuevo_mensaje');
    });
  }
}

function openPostItModal(childId) {
  state.activePostItChildId = childId;
  const users = DB.getUsers();
  const child = users.find(u => u.id === childId);
  const childName = child ? (child.nickname || child.name) : 'tu hijo(a)';

  if (DOM.lblPostItTargetChild) {
    DOM.lblPostItTargetChild.textContent = childName;
  }

  const existingPostIt = DB.getPostIt(childId);
  const currentText = existingPostIt ? existingPostIt.text : '';

  if (DOM.inputPostItText) {
    DOM.inputPostItText.value = currentText;
    if (DOM.lblPostItCharCount) {
      DOM.lblPostItCharCount.textContent = `${currentText.length}/120`;
    }
  }

  if (DOM.modalEditPostIt) {
    DOM.modalEditPostIt.classList.remove('hidden');
    setTimeout(() => {
      if (DOM.inputPostItText) DOM.inputPostItText.focus();
    }, 150);
  }
}

function closePostItModal() {
  if (DOM.modalEditPostIt) {
    DOM.modalEditPostIt.classList.add('hidden');
  }
}

// ============================================================================
// MENSAJERÍA FAMILIAR SEGURA (COMUNICACIÓN INTERNA DENTRO DE LA APLICACIÓN)
// ============================================================================
function openFamilyChatModal(targetChildId = null) {
  let childId = targetChildId;

  if (!childId) {
    if (state.currentUser && state.currentUser.role === 'child') {
      childId = state.currentUser.id;
    } else if (state.currentUser && state.currentUser.role === 'parent') {
      const children = DB.getChildrenForParent(state.currentUser);
      if (children.length > 0) childId = children[0].id;
    } else if (state.activeChildForDoctor) {
      childId = state.activeChildForDoctor.id;
    }
  }

  state.activeChatChildId = childId;
  const users = DB.getUsers();
  const child = users.find(u => u.id === childId);

  // Configurar títulos del interlocutor
  if (state.currentUser && state.currentUser.role === 'child') {
    const parentName = state.currentUser.parentName || 'Papás / Familia';
    if (DOM.txtChatCounterpartName) DOM.txtChatCounterpartName.textContent = `💬 Mensajes con ${parentName}`;
    if (DOM.txtChatStatusSubtitle) DOM.txtChatStatusSubtitle.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-300 animate-pulse"></span><span>Tus papás te leen dentro de Balú</span>';
  } else if (state.currentUser && state.currentUser.role === 'parent') {
    const childDisplayName = child ? (child.nickname || child.name) : 'Hijo(a)';
    if (DOM.txtChatCounterpartName) DOM.txtChatCounterpartName.textContent = `💬 Chat Familiar con ${childDisplayName}`;
    if (DOM.txtChatStatusSubtitle) DOM.txtChatStatusSubtitle.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-300 animate-pulse"></span><span>Comunicación directa sin salir de la app</span>';
  } else {
    if (DOM.txtChatCounterpartName) DOM.txtChatCounterpartName.textContent = `💬 Chat Familiar del Paciente`;
    if (DOM.txtChatStatusSubtitle) DOM.txtChatStatusSubtitle.innerHTML = '<span>Historial de comunicación familiar interna</span>';
  }

  renderChatQuickPhrases();
  renderFamilyChat();

  if (DOM.modalEmergencySOS) {
    DOM.modalEmergencySOS.classList.remove('hidden');
    setTimeout(() => {
      if (DOM.inputFamilyChatMessage) DOM.inputFamilyChatMessage.focus();
    }, 150);
  }

  // Voz cariñosa de Balú si es el niño
  if (state.currentUser && state.currentUser.role === 'child') {
    speakAvatar("¡Aquí puedes platicarle a tus papás todo lo que sientes sin salir de Balú! Ellos te responderán aquí mismo.", null, 'chat_info');
  }
}

function closeFamilyChatModal() {
  if (DOM.modalEmergencySOS) {
    DOM.modalEmergencySOS.classList.add('hidden');
  }
}

function renderChatQuickPhrases() {
  if (!DOM.chatQuickPhrasesContainer) return;
  const isChild = state.currentUser && state.currentUser.role === 'child';

  const childPhrases = [
    "🧸 Ya jugué con Balú",
    "❤️ ¡Te quiero mucho!",
    "🤗 Ya me siento mejor",
    "✨ Me desinflé completito",
    "🍦 ¿Podemos platicar un ratito?",
    "🥺 Me siento un poquito triste"
  ];

  const parentPhrases = [
    "❤️ ¡Te amo mucho mi vida!",
    "🧸 Respira despacito con Balú",
    "✨ Eres muy fuerte y valiente",
    "👍 Ya vi tu progreso, ¡muchas felicidades!",
    "🤗 En un ratito te doy un abrazo fuerte",
    "🍦 ¿Quieres que vayamos por algo rico?"
  ];

  const phrases = isChild ? childPhrases : parentPhrases;

  DOM.chatQuickPhrasesContainer.innerHTML = phrases.map(p => `
    <button type="button" class="btn-chat-quick-phrase shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-medium transition-all active:scale-95 whitespace-nowrap">
      ${p}
    </button>
  `).join('');

  DOM.chatQuickPhrasesContainer.querySelectorAll('.btn-chat-quick-phrase').forEach(btn => {
    btn.addEventListener('click', () => {
      const text = btn.textContent.trim();
      sendFamilyChatMessage(text);
    });
  });
}

function renderFamilyChat() {
  if (!DOM.chatMessagesList) return;
  const childId = state.activeChatChildId;
  if (!childId) {
    DOM.chatMessagesList.innerHTML = `
      <div class="p-6 text-center text-slate-400">
        <span class="text-3xl block mb-1">💬</span>
        <p>Selecciona un chat familiar para comenzar.</p>
      </div>
    `;
    return;
  }

  const messages = DB.getChatMessages(childId);

  if (messages.length === 0) {
    DOM.chatMessagesList.innerHTML = `
      <div class="p-8 text-center text-slate-400">
        <div class="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl mb-3 shadow-inner">
          🧸💬
        </div>
        <h5 class="font-['Fredoka'] font-bold text-slate-700 text-sm mb-1">¡Comienza su conversación familiar!</h5>
        <p class="text-[11px] text-slate-400 max-w-xs mx-auto">
          Los mensajes que se envíen aquí son privados y seguros, exclusivos para que la familia se acompañe dentro de Balú sin salir a otras apps.
        </p>
      </div>
    `;
    return;
  }

  const currentRole = state.currentUser ? state.currentUser.role : 'parent';

  DOM.chatMessagesList.innerHTML = messages.map(msg => {
    const isMe = (currentRole === 'child' && msg.senderRole === 'child') ||
                 (currentRole === 'parent' && msg.senderRole === 'parent');

    if (isMe) {
      return `
        <div class="flex justify-end mb-2.5">
          <div class="max-w-[82%] sm:max-w-[75%] bg-emerald-600 text-white rounded-2xl rounded-tr-xs p-3 shadow-sm text-left">
            <p class="text-xs sm:text-sm font-medium leading-relaxed whitespace-pre-wrap break-words">${escapeHTML(msg.text)}</p>
            <div class="mt-1 flex items-center justify-end gap-1 text-[10px] text-emerald-100/90 font-mono">
              <span>${msg.time || ''}</span>
              <span title="Entregado">✓✓</span>
            </div>
          </div>
        </div>
      `;
    } else {
      const senderTag = msg.senderName || (msg.senderRole === 'child' ? 'Hijo(a)' : 'Papás');
      return `
        <div class="flex justify-start mb-2.5">
          <div class="max-w-[82%] sm:max-w-[75%] bg-white text-slate-800 rounded-2xl rounded-tl-xs p-3 shadow-xs border border-slate-200 text-left">
            <div class="text-[10px] font-bold text-emerald-800 mb-0.5 flex items-center gap-1">
              <span>${msg.senderRole === 'child' ? '🧸' : '👨‍👩‍👧‍👦'}</span>
              <span>${senderTag}</span>
            </div>
            <p class="text-xs sm:text-sm font-normal text-slate-800 leading-relaxed whitespace-pre-wrap break-words">${escapeHTML(msg.text)}</p>
            <div class="mt-1 flex items-center justify-end text-[10px] text-slate-400 font-mono">
              <span>${msg.time || ''}</span>
            </div>
          </div>
        </div>
      `;
    }
  }).join('');

  setTimeout(() => {
    if (DOM.chatMessagesList) {
      DOM.chatMessagesList.scrollTop = DOM.chatMessagesList.scrollHeight;
    }
  }, 50);
}

function sendFamilyChatMessage(overrideText = null) {
  const childId = state.activeChatChildId;
  if (!childId) return;

  const rawText = overrideText || (DOM.inputFamilyChatMessage ? DOM.inputFamilyChatMessage.value : '');
  const text = (rawText || '').trim();
  if (!text) return;

  let senderRole = 'parent';
  let senderName = 'Familia';

  if (state.currentUser) {
    senderRole = state.currentUser.role || 'parent';
    if (senderRole === 'child') {
      senderName = state.currentUser.nickname || state.currentUser.name || 'Niño';
    } else if (senderRole === 'parent') {
      const rel = state.currentUser.relationship || 'Papá/Mamá';
      const name = (state.currentUser.fullName || state.currentUser.name || '').split(' ')[0];
      senderName = name ? `${rel} (${name})` : rel;
    }
  }

  DB.sendChatMessage(childId, senderRole, senderName, text);

  if (DOM.inputFamilyChatMessage) {
    DOM.inputFamilyChatMessage.value = '';
  }

  renderFamilyChat();

  // Si el padre envió el mensaje y el niño está en sesión activa, Balú le avisa con su voz
  if (senderRole === 'parent') {
    if (state.currentUser && state.currentUser.role === 'child' && (state.currentUser.id === childId || state.currentUser.pairingCode === childId)) {
      const msg = "Te han dejado un nuevo mensaje. Ve a revisar lo antes posible, ¡puede que sea urgente!";
      speakAvatar(msg, null, 'nuevo_mensaje');
    }
  }
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[tag] || tag));
}

// Aliases para compatibilidad con llamadas y listeners existentes
const openEmergencyModal = openFamilyChatModal;
const closeEmergencyModal = closeFamilyChatModal;
window.openPostItModal = openPostItModal;
window.closePostItModal = closePostItModal;
window.openFamilyChatModal = openFamilyChatModal;
window.closeFamilyChatModal = closeFamilyChatModal;
window.sendFamilyChatMessage = sendFamilyChatMessage;

// ============================================================================
// CONCATENACIÓN MÉDICA MEDIANTE CLAVE ÚNICA Y VALIDACIÓN DE PACIENTE
// ============================================================================
async function processPairingCode(rawCode) {
  if (DOM.doctorPairError) DOM.doctorPairError.classList.add('hidden');

  if (!rawCode || !rawCode.trim()) {
    const errorMsg = "Por favor ingresa la clave única del niño (ej: BALU-8421).";
    if (DOM.doctorPairError) {
      DOM.doctorPairError.textContent = errorMsg;
      DOM.doctorPairError.classList.remove('hidden');
    } else {
      alert(errorMsg);
    }
    return;
  }

  const match = rawCode.match(/BALU-\d{4}/i);
  const code = match ? match[0].toUpperCase() : rawCode.trim().toUpperCase();

  const childName = DOM.inputPairChildName ? DOM.inputPairChildName.value.trim() : null;
  const childAge = DOM.inputPairChildAge ? DOM.inputPairChildAge.value.trim() : null;

  if (!childAge) {
    const errorMsg = "Por favor ingresa la edad real del paciente (años) para verificar que esté registrado.";
    if (DOM.doctorPairError) {
      DOM.doctorPairError.textContent = errorMsg;
      DOM.doctorPairError.classList.remove('hidden');
    } else {
      alert(errorMsg);
    }
    return;
  }

  const doctorUsername = state.currentUser ? (state.currentUser.username || state.currentUser.id || '') : '';
  const res = await DB.linkChildToDoctor(doctorUsername, code, childName, childAge);
  if (res.success) {
    if (DOM.doctorPairError) DOM.doctorPairError.classList.add('hidden');
    if (DOM.modalDoctorPair) DOM.modalDoctorPair.classList.add('hidden');
    alert(`🎉 ¡Excelente! El paciente ${res.child.name} (${res.child.age} años) ha sido validado y vinculado a tu consultorio.`);
    loadDoctorDashboard(res.child.id);
  } else {
    if (DOM.doctorPairError) {
      DOM.doctorPairError.textContent = `⚠️ ${res.error}`;
      DOM.doctorPairError.classList.remove('hidden');
    }
    alert(`⚠️ ${res.error}`);
  }
}

// ============================================================================
// DASHBOARD DEL MÉDICO (HISTORIAL Y CONCATENACIÓN)
// ============================================================================
function loadDoctorDashboard(selectChildId = null) {
  if (!state.currentUser || state.currentUser.role !== 'doctor') {
    const doctors = DB.getUsers().filter(u => u.role === 'doctor');
    if (doctors.length > 0) {
      state.currentUser = doctors[0];
      DB.setCurrentUser(state.currentUser);
      DOM.userNameDisplay.textContent = state.currentUser.name;
    }
  }

  const doctorUsername = state.currentUser ? (state.currentUser.username || state.currentUser.id || '') : '';
  renderDoctorPatientList(DOM.inputSearchPatient ? DOM.inputSearchPatient.value : '');

  const patientIds = DB.getDoctorPatientIds(doctorUsername);
  const users = DB.getUsers();
  const children = users.filter(u => patientIds.includes(u.id));

  if (children.length > 0) {
    const targetChild = selectChildId ? children.find(c => c.id === selectChildId) || children[0] : children[0];
    selectDoctorPatient(targetChild);
  } else {
    DOM.docPatientName.textContent = "Sin pacientes vinculados";
    DOM.docPatientMeta.textContent = "Presiona 'Concatenar' para vincular a tu primer paciente.";
  }
}

function renderDoctorPatientList(query = '') {
  DOM.doctorPatientList.innerHTML = '';
  const doctorUsername = state.currentUser ? (state.currentUser.username || state.currentUser.id || '') : '';
  const patientIds = DB.getDoctorPatientIds(doctorUsername);
  const users = DB.getUsers();
  const children = users.filter(u => patientIds.includes(u.id));

  const filtered = children.filter(c => c.name.toLowerCase().includes(query.toLowerCase()));

  if (filtered.length === 0) {
    DOM.doctorPatientList.innerHTML = `
      <div class="p-4 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl">
        No hay pacientes vinculados. Pulsa "+ Concatenar" para agregar uno con su clave única.
      </div>
    `;
    return;
  }

  filtered.forEach(child => {
    const sessions = DB.getSessions(child.id);
    const lastSession = sessions.length > 0 ? sessions[0] : null;

    const card = document.createElement('div');
    const isSelected = state.activeChildForDoctor && state.activeChildForDoctor.id === child.id;

    card.className = `p-3 rounded-2xl border cursor-pointer transition-all ${
      isSelected 
        ? 'bg-indigo-50/80 border-indigo-300 shadow-xs' 
        : 'bg-white hover:bg-slate-50 border-slate-100'
    }`;

    const riskBadge = lastSession && lastSession.status === 'TAQUIPNEA_ANSIEDAD'
      ? `<span class="text-[9px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">Taquipnea (${lastSession.rpm} RPM)</span>`
      : `<span class="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Estable</span>`;

    card.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <h4 class="font-['Fredoka'] font-bold text-sm text-indigo-950">${child.name}</h4>
        ${riskBadge}
      </div>
      <div class="flex items-center justify-between text-[11px] text-slate-400">
        <span>${child.age} años • ${child.pairingCode}</span>
        <span>${sessions.length} sesiones</span>
      </div>
    `;

    card.addEventListener('click', () => {
      selectDoctorPatient(child);
    });

    DOM.doctorPatientList.appendChild(card);
  });
}

function selectDoctorPatient(child) {
  state.activeChildForDoctor = child;
  renderDoctorPatientList(DOM.inputSearchPatient.value);

  DOM.docPatientName.textContent = child.name;
  const phoneMeta = child.parentPhone ? ` • 📞 Papás: ${child.parentPhone}` : '';
  DOM.docPatientMeta.textContent = `ID: ${child.pairingCode} • Edad: ${child.age} años${phoneMeta} • Registrado: ${child.registeredAt || 'Reciente'}`;

  // Cargar notas médicas
  DOM.txtClinicalNotes.value = DB.getNotes(child.id);

  // Cargar cita médica agendada
  renderDoctorAppointment(child.id);

  // Poblar selector de sesiones
  const sessions = DB.getSessions(child.id);
  DOM.metricTotalSessions.textContent = sessions.length;
  DOM.selectPatientSession.innerHTML = '';

  if (sessions.length === 0) {
    DOM.selectPatientSession.innerHTML = `<option value="">Sin sesiones registradas aún</option>`;
    resetChartsPlaceholder();
    DOM.metricRPM.textContent = "--";
    DOM.metricHz.textContent = "Equiv: -- Hz";
    DOM.metricDiagnostico.textContent = "En espera de primera sesión";
    DOM.docPatientRiskBadge.classList.add('hidden');
    return;
  }

  sessions.forEach((s, idx) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = `Sesión ${sessions.length - idx}: ${s.timestamp || s.date || 'Reciente'} (${s.rpm} RPM)`;
    DOM.selectPatientSession.appendChild(opt);
  });

  // Mostrar la sesión más reciente
  displaySessionTelemetry(sessions[0]);
}

function displaySessionTelemetry(session) {
  DOM.metricRPM.textContent = session.rpm;
  DOM.metricHz.textContent = `Equiv: ${session.hz} Hz`;
  DOM.metricDuration.textContent = `Duración: ${session.duration ? session.duration.toFixed(1) : '12.0'}s`;

  if (session.status === 'TAQUIPNEA_ANSIEDAD') {
    DOM.metricDiagnostico.textContent = "⚠️ Taquipnea (Crisis de Ansiedad)";
    DOM.metricDiagnostico.className = "font-['Fredoka'] font-bold text-sm text-rose-600 block mt-1";
    DOM.cardEstadoClinico.className = "bg-rose-50 rounded-2xl p-3 border border-rose-200";
    DOM.docPatientRiskBadge.className = "text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-rose-100 text-rose-700";
    DOM.docPatientRiskBadge.textContent = "Alerta Ansiedad";
    DOM.docPatientRiskBadge.classList.remove('hidden');
  } else {
    DOM.metricDiagnostico.textContent = "✅ Respiración Estable (Normal)";
    DOM.metricDiagnostico.className = "font-['Fredoka'] font-bold text-sm text-emerald-600 block mt-1";
    DOM.cardEstadoClinico.className = "bg-emerald-50 rounded-2xl p-3 border border-emerald-200";
    DOM.docPatientRiskBadge.className = "text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700";
    DOM.docPatientRiskBadge.textContent = "Normal";
    DOM.docPatientRiskBadge.classList.remove('hidden');
  }

  // Actualizar gráficas con la data guardada
  if (session.times && session.rmsSmooth) {
    updateCharts(session.times, session.rmsSmooth, session.peakIndices || session.peaks || [], session.duration || 12);
  }

  addDoctorLog(`Inspeccionando sesión de ${session.timestamp || session.date || 'Reciente'}: ${session.rpm} RPM (${session.status}).`);
}

function addDoctorLog(msg) {
  const time = new Date().toLocaleTimeString();
  const entry = document.createElement('div');
  entry.className = "p-1.5 rounded bg-slate-50 border border-slate-100 flex items-start gap-1.5";
  entry.innerHTML = `<span class="text-indigo-400 font-semibold">[${time}]</span> <span>${msg}</span>`;
  if (DOM.sessionLog) DOM.sessionLog.prepend(entry);
}

// ============================================================================
// MOTOR DE VOZ EXCLUSIVO DE KODA (ELEVENLABS) - CERO SÍNTESIS ROBÓTICA
// ============================================================================
const KODA_PRELOADED_AUDIOS = {};

function initVoiceEngine() {
  // Pre-cargar los audios reales de ElevenLabs en memoria del navegador para reproducción inmediata
  const keys = [
    'saludo', 'inflado', 'desinflado', 'tranquilo', 'chat_info',
    'foto_perfil', 'cita', 'nuevo_mensaje',
    'azul', 'juguemos', 'juguetemascota', 'olor', 'sonidos', 'tocar', 'detalles'
  ];
  keys.forEach(k => {
    const src = getKodaAudioSource(k);
    if (src) {
      try {
        const a = new Audio();
        a.preload = 'auto';
        a.src = src;
        KODA_PRELOADED_AUDIOS[k] = a;
      } catch (e) {}
    }
  });
}

function detectKodaAudioKey(text) {
  if (!text) return null;
  const t = text.toLowerCase();
  if (t.includes('color azul') || t.includes('3 cosas que veas')) {
    return 'azul';
  }
  if (t.includes('tócalo') || t.includes('rasposo') || t.includes('busca algo cerca')) {
    return 'tocar';
  }
  if (t.includes('ruidos o sonidos') || t.includes('escuchemos con atención')) {
    return 'sonidos';
  }
  if (t.includes('olor o sabor') || t.includes('sabor rico')) {
    return 'olor';
  }
  if (t.includes('juguete favorito') || t.includes('mascota')) {
    return 'juguetemascota';
  }
  if (t.includes('cinco detalles') || t.includes('detalles pequeños')) {
    return 'detalles';
  }
  if (t.includes('cómo te sientes') || t.includes('todo estará bien')) {
    return 'juguemos';
  }
  if (t.includes('linda foto') || t.includes('foto elegiste') || t.includes('ves genial')) {
    return 'foto_perfil';
  }
  if (t.includes('nueva cita') || t.includes('ve a revisar que d') || t.includes('revisar que dia') || t.includes('quedó agendada tu cita') || t.includes('tienes una cita')) {
    return 'cita';
  }
  if (t.includes('nuevo mensaje') || t.includes('te han dejado un nuevo') || t.includes('puede que sea urgente') || t.includes('lo antes posible')) {
    return 'nuevo_mensaje';
  }
  if (t.includes('emoción') || t.includes('compañero de aventuras') || t.includes('vamos a jugar juntos') || (t.includes('hola') && t.includes('balú')) || t.includes('amigo de balú')) {
    return 'saludo';
  }
  if (t.includes('como un globo') || t.includes('un poquito rápida') || t.includes('respirar juntos despacito') || t.includes('llené de aire') || t.includes('inflé')) {
    return 'inflado';
  }
  if (t.includes('desinflaste por completo') || t.includes('yupi') || (t.includes('desinfl') && t.includes('paz'))) {
    return 'desinflado';
  }
  if (t.includes('respiración se siente tranquila') || t.includes('trabajo fantástico') || t.includes('tranquilo y en paz') || t.includes('genial y muy tranquilo') || t.includes('qué bien')) {
    return 'tranquilo';
  }
  if (t.includes('platicarle a tus papás') || t.includes('sin salir de balú') || t.includes('responderán aquí mismo')) {
    return 'chat_info';
  }
  return null;
}

function getKodaAudioSource(keyOrPath) {
  if (!keyOrPath) return null;
  const lk = typeof keyOrPath === 'string' ? keyOrPath.toLowerCase() : keyOrPath;
  if (window.KODA_AUDIO_BASE64) {
    if (window.KODA_AUDIO_BASE64[keyOrPath]) return window.KODA_AUDIO_BASE64[keyOrPath];
    if (window.KODA_AUDIO_BASE64[lk]) return window.KODA_AUDIO_BASE64[lk];
  }
  if (CONFIG_VOZ_INFANTIL.audiosKoda) {
    if (CONFIG_VOZ_INFANTIL.audiosKoda[keyOrPath]) return CONFIG_VOZ_INFANTIL.audiosKoda[keyOrPath];
    if (CONFIG_VOZ_INFANTIL.audiosKoda[lk]) return CONFIG_VOZ_INFANTIL.audiosKoda[lk];
  }
  if (typeof keyOrPath === 'string' && (keyOrPath.includes('/') || keyOrPath.endsWith('.mp3') || keyOrPath.startsWith('data:audio'))) {
    return keyOrPath;
  }
  return null;
}

function startAvatarMouthAnimation() {
  stopAvatarMouthAnimation();
  let open = false;
  state.mouthAnimationInterval = setInterval(() => {
    open = !open;
    const activeGroup = getActiveAvatarGroup();
    const mouth = activeGroup ? activeGroup.querySelector('.avatar-mouth') : DOM.bearMouth;
    if (mouth) {
      const openPath = mouth.getAttribute('data-mouth-open') || 'M142 150 Q150 166 158 150';
      const closedPath = mouth.getAttribute('data-mouth-closed') || 'M142 153 Q150 162 158 153';
      mouth.setAttribute('d', open ? openPath : closedPath);
    }
  }, 160);
}

function stopAvatarMouthAnimation() {
  if (state.mouthAnimationInterval) {
    clearInterval(state.mouthAnimationInterval);
    state.mouthAnimationInterval = null;
  }
  const activeGroup = getActiveAvatarGroup();
  const mouth = activeGroup ? activeGroup.querySelector('.avatar-mouth') : DOM.bearMouth;
  if (mouth) {
    const closedPath = mouth.getAttribute('data-mouth-closed') || 'M142 153 Q150 162 158 153';
    mouth.setAttribute('d', closedPath);
  }
}

function speakAvatar(text, onComplete, audioKeyOrSrc = null) {
  state.lastSpokenText = text;
  if (DOM.avatarDialogue) DOM.avatarDialogue.textContent = text;

  if (!state.soundEnabled) {
    if (onComplete) onComplete();
    return;
  }

  // 1. Detener cualquier audio previo
  if (state.activeAudioElement) {
    try {
      state.activeAudioElement.pause();
      state.activeAudioElement.currentTime = 0;
    } catch (e) {}
    state.activeAudioElement = null;
  }
  stopAvatarMouthAnimation();

  // 2. Resolver clave o ruta de audio MP3 de Koda (ElevenLabs)
  const matchedKey = audioKeyOrSrc || detectKodaAudioKey(text);
  if (matchedKey) {
    state.lastAudioKey = matchedKey;
  }
  const audioPath = getKodaAudioSource(matchedKey);

  // 3. Reproducir EXCLUSIVAMENTE el audio real de Koda (ElevenLabs)
  if (audioPath) {
    try {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = audioPath;
      state.activeAudioElement = audio;

      audio.onplay = () => {
        state.pendingAutoGreeting = null;
        state.pendingAudioPlayback = null;
        startAvatarMouthAnimation();
      };

      audio.onended = () => {
        stopAvatarMouthAnimation();
        state.activeAudioElement = null;
        if (onComplete) onComplete();
      };

      audio.onerror = (err) => {
        console.warn("⚠️ Audio de ElevenLabs no disponible en:", audioPath, err);
        stopAvatarMouthAnimation();
        state.activeAudioElement = null;
        if (onComplete) onComplete();
      };

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          // Si el navegador bloquea autoplay por falta de interacción previa:
          if (err && err.name === 'NotAllowedError') {
            console.log("ℹ️ Autoplay pausado. Listo para hablar con voz de Koda al primer toque/clic.");
            state.pendingAudioPlayback = { text, onComplete, key: matchedKey };
          } else {
            stopAvatarMouthAnimation();
            if (onComplete) onComplete();
          }
        });
      }
    } catch (e) {
      stopAvatarMouthAnimation();
      if (onComplete) onComplete();
    }
  } else {
    // Si la frase no tiene audio asignado, se muestra el texto en la burbuja sin voz sintética
    stopAvatarMouthAnimation();
    if (onComplete) onComplete();
  }
}

function playTone(freq = 440, type = 'sine', duration = 0.8) {
  if (!state.soundEnabled) return;
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {}
}

function getAudioContext() {
  if (!state.audioContext) {
    state.audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (state.audioContext.state === 'suspended') {
    state.audioContext.resume();
  }
  return state.audioContext;
}

// ============================================================================
// FLUJO INFANTIL: GROUNDING Y GRABACIÓN (GUARDADO SILENCIOSO EN EXPEDIENTE)
// ============================================================================
function nextGroundingQuestion() {
  // Si la baraja está vacía, se barajan todas las preguntas aleatoriamente (Fisher-Yates)
  if (!state.groundingDeck || state.groundingDeck.length === 0) {
    const indices = groundingPrompts.map((_, i) => i);

    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = indices[i];
      indices[i] = indices[j];
      indices[j] = temp;
    }

    // Evitar que la primera pregunta de la nueva ronda sea idéntica a la última de la ronda anterior
    if (indices.length > 1 && indices[0] === state.lastGroundingPromptIndex) {
      const swapIdx = indices.length - 1;
      const temp = indices[0];
      indices[0] = indices[swapIdx];
      indices[swapIdx] = temp;
    }

    state.groundingDeck = indices;
    state.groundingStepInRound = 0;
  }

  // Extraer la siguiente pregunta en orden aleatorio (sin repetir dentro de la ronda)
  const nextIndex = state.groundingDeck.shift();
  state.lastGroundingPromptIndex = nextIndex;
  state.groundingStepInRound = (state.groundingStepInRound || 0) + 1;
  state.currentGroundingStep = nextIndex;

  const q = groundingPrompts[nextIndex];

  // Actualizar el botón indicando el progreso en la ronda aleatoria
  DOM.btnGroundingText.textContent = `Siguiente Pregunta (${state.groundingStepInRound}/${groundingPrompts.length})`;
  speakAvatar(q.prompt, null, q.audioKey);
}

function isMicrophoneStreamAvailable() {
  return !!(
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    (window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  );
}
// ======================================================
// CALIBRACIÓN DE VOZ: CINCO LECTURAS DE DIEZ SEGUNDOS
// ======================================================

const calibrationPrompts = [
  "Hola, Balú. Hoy quiero jugar contigo y aprender cosas nuevas.",
  "Me gusta mirar las nubes porque parecen animales y figuras.",
  "Mi animal favorito es el que puede correr, saltar y jugar.",
  "Cuando estoy tranquilo me gusta escuchar música y descansar.",
  "Hoy quiero contar una historia bonita y compartirla contigo."
];

let calibrationIndex = 0;
let calibrationTimerInterval = null;
let calibrationSamples = [];
let calibrationStream = null;
let calibrationRecorder = null;
let calibrationChunks = [];

function openVoiceCalibration() {
  calibrationIndex = 0;
  calibrationSamples = [];

  DOM.voiceCalibrationModal.classList.remove('hidden');

  DOM.calibrationStatus.textContent =
    "Presiona comenzar cuando estés listo.";

  DOM.btnStartCalibration.classList.remove('hidden');
  DOM.btnStartCalibration.disabled = false;
  DOM.btnStartCalibration.textContent = "Comenzar";

  showCalibrationPrompt();
}

function showCalibrationPrompt() {
  DOM.calibrationStep.textContent =
    `PRUEBA ${calibrationIndex + 1} DE 5`;

  DOM.calibrationText.textContent =
    calibrationPrompts[calibrationIndex];

  DOM.calibrationTimer.textContent = "10";
}

async function startCalibration() {
  try {
    calibrationStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      }
    });

    DOM.btnStartCalibration.classList.add('hidden');

    recordCalibrationPrompt();

  } catch (error) {
    console.error("Error al acceder al micrófono:", error);

    DOM.calibrationStatus.textContent =
      "No se pudo acceder al micrófono. Revisa los permisos.";
  }
}

function recordCalibrationPrompt() {
  calibrationChunks = [];

  calibrationRecorder = new MediaRecorder(calibrationStream);

  calibrationRecorder.ondataavailable = event => {
    if (event.data.size > 0) {
      calibrationChunks.push(event.data);
    }
  };

  calibrationRecorder.onstop = async () => {
    const audioBlob = new Blob(calibrationChunks, {
      type: calibrationRecorder.mimeType
    });

    const audioBase64 = await blobToBase64(audioBlob);

    calibrationSamples.push({
      prompt: calibrationIndex + 1,
      text: calibrationPrompts[calibrationIndex],
      audio: audioBase64,
      duration: 10,
      date: new Date().toISOString()
    });

    calibrationIndex++;

    if (calibrationIndex < calibrationPrompts.length) {
      showCalibrationPrompt();

      DOM.calibrationStatus.textContent =
        "¡Muy bien! Vamos con la siguiente lectura.";

      setTimeout(recordCalibrationPrompt, 1000);

    } else {
      finishVoiceCalibration();
    }
  };

  calibrationRecorder.start();

  DOM.calibrationStatus.textContent =
    "¡Te estoy escuchando! Lee el texto en voz alta.";

  let seconds = 10;

  DOM.calibrationTimer.textContent = seconds;

  calibrationTimerInterval = setInterval(() => {
    seconds--;

    DOM.calibrationTimer.textContent = seconds;

    if (seconds <= 0) {
      clearInterval(calibrationTimerInterval);

      if (calibrationRecorder &&
          calibrationRecorder.state === "recording") {
        calibrationRecorder.stop();
      }
    }
  }, 1000);
}

function finishVoiceCalibration() {
  if (calibrationStream) {
    calibrationStream.getTracks().forEach(track => track.stop());
    calibrationStream = null;
  }

  const userId = state.currentUser.id;

  localStorage.setItem(
    `balu_voice_calibration_${userId}`,
    JSON.stringify({
      completed: true,
      samples: calibrationSamples,
      date: new Date().toISOString()
    })
  );

  DOM.calibrationStep.textContent = "¡CALIBRACIÓN TERMINADA!";
  DOM.calibrationText.textContent =
    "¡Excelente! Balú ya tiene tus cinco grabaciones.";

  DOM.calibrationTimer.textContent = "✓";

  DOM.calibrationStatus.textContent =
    "Tus grabaciones quedaron guardadas.";

  DOM.btnStartCalibration.classList.remove('hidden');
  DOM.btnStartCalibration.textContent = "Finalizar";

  DOM.btnStartCalibration.onclick = () => {
    DOM.voiceCalibrationModal.classList.add('hidden');
  };
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onloadend = () => {
      resolve(reader.result);
    };

    reader.onerror = reject;

    reader.readAsDataURL(blob);
  });
}
async function startRecording() {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  // 1. Detectar si el navegador cuenta con soporte de micrófono en vivo continuo (PC / localhost / HTTPS / Chrome flag)
  const canStreamLive = isMicrophoneStreamAvailable();

  if (!canStreamLive) {
    // Modo Móvil / HTTP: Invocar el grabador de audio nativo del teléfono sin errores
    console.log("📱 Dispositivo móvil en red local HTTP detectado: usando grabador nativo del teléfono.");
    if (DOM.mobileAudioCapture) {
      DOM.mobileAudioCapture.click();
    } else {
      fallbackSimulatedMobileAnalysis();
    }
    return;
  }

  // 2. Si soporta captura en vivo (PC / HTTPS)
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.mediaStream = stream;

    state.audioSourceNode = ctx.createMediaStreamSource(stream);
    state.scriptProcessorNode = ctx.createScriptProcessor(4096, 1, 1);
    state.pcmChunks = [];

    state.scriptProcessorNode.onaudioprocess = (e) => {
      if (!state.isRecording) return;
      const inputData = e.inputBuffer.getChannelData(0);
      state.pcmChunks.push(new Float32Array(inputData));

      // Medidor de nivel en vivo
      let sum = 0;
      for (let i = 0; i < inputData.length; i += 16) {
        sum += Math.abs(inputData[i]);
      }
      const avg = sum / (inputData.length / 16);
      DOM.micDot.className = avg > 0.02 
        ? "w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" 
        : "w-2.5 h-2.5 rounded-full bg-rose-500";
    };

    state.audioSourceNode.connect(state.scriptProcessorNode);
    state.scriptProcessorNode.connect(ctx.destination);
    state.isRecording = true;

    DOM.btnRecord.className = "flex-1 py-3.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-['Fredoka'] font-bold text-base shadow-lg shadow-rose-300 flex items-center justify-center gap-2 active:scale-95 transition-all animate-pulse";
    DOM.recordIcon.textContent = "⏹️";
    DOM.btnRecordText.textContent = "Listo, ya hablé";
    DOM.micText.textContent = "Balú te está escuchando con atención...";
    DOM.liveBars.classList.remove('hidden');

  } catch (err) {
    console.warn("getUserMedia falló o fue cancelado. Intentando grabador nativo móvil...", err);
    if (DOM.mobileAudioCapture) {
      DOM.mobileAudioCapture.click();
    } else {
      fallbackSimulatedMobileAnalysis();
    }
  }
}

function stopRecording() {
  if (!state.isRecording) return;
  state.isRecording = false;

  if (state.scriptProcessorNode) {
    state.scriptProcessorNode.disconnect();
    state.scriptProcessorNode = null;
  }
  if (state.audioSourceNode) {
    state.audioSourceNode.disconnect();
    state.audioSourceNode = null;
  }
  if (state.mediaStream) {
    state.mediaStream.getTracks().forEach(t => t.stop());
    state.mediaStream = null;
  }

  DOM.btnRecord.className = "flex-1 py-3.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-['Fredoka'] font-bold text-base shadow-lg shadow-amber-200 flex items-center justify-center gap-2 active:scale-95 transition-all";
  DOM.recordIcon.textContent = "🎤";
  DOM.btnRecordText.textContent = "Cuéntame";
  DOM.micDot.className = "w-2.5 h-2.5 rounded-full bg-slate-300";
  DOM.micText.textContent = "¡Muy bien! Balú está procesando lo que dijiste...";
  DOM.liveBars.classList.add('hidden');

  // Procesar muestras
  const totalLength = state.pcmChunks.reduce((acc, chunk) => acc + chunk.length, 0);
  if (totalLength === 0) return;

  const mergedPCM = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of state.pcmChunks) {
    mergedPCM.set(chunk, offset);
    offset += chunk.length;
  }
  state.pcmChunks = [];

  const sr = state.audioContext ? state.audioContext.sampleRate : 44100;
  const duration = totalLength / sr;

  finishAudioAnalysisAndSave(mergedPCM, sr, duration, 'Sesión grabada con micrófono en vivo continuo.');
}

async function handleMobileAudioFile(file) {
  DOM.micText.textContent = "Balú está escuchando tu grabación con atención...";
  DOM.micDot.className = "w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping";
  if (DOM.liveBars) DOM.liveBars.classList.remove('hidden');

  try {
    const arrayBuffer = await file.arrayBuffer();
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const pcmData = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;
    const duration = audioBuffer.duration;

    console.log("🎤 Audio recibido de celular decodificado:", { duration, sr, samples: pcmData.length });
    finishAudioAnalysisAndSave(pcmData, sr, duration, 'Sesión grabada desde teléfono celular (micrófono nativo).');

  } catch (err) {
    console.warn("No se pudo decodificar el formato del archivo de audio móvil:", err);
    fallbackSimulatedMobileAnalysis();
  } finally {
    if (DOM.mobileAudioCapture) DOM.mobileAudioCapture.value = '';
    DOM.micDot.className = "w-2.5 h-2.5 rounded-full bg-slate-300";
    if (DOM.liveBars) DOM.liveBars.classList.add('hidden');
    DOM.micText.textContent = "Micrófono listo. Pulsa \"Cuéntame\" para hablar.";
  }
}

function fallbackSimulatedMobileAnalysis() {
  DOM.micText.textContent =
    "No se pudo obtener una medición confiable. Inténtalo nuevamente.";

  DOM.micDot.className =
    "w-2.5 h-2.5 rounded-full bg-rose-500";

  console.warn(
    "Medición cancelada: no hay datos de audio válidos."
  );
}

function finishAudioAnalysisAndSave(pcmData, sr, duration, sourceNote = 'Sesión grabada por el niño mediante respuesta de voz.') {
  const effDuration = Math.max(duration, 3.0);
  const analysis = analyzeRespirationDSP(pcmData, sr, effDuration);

  // GUARDAR SILENCIOSAMENTE LA SESIÓN EN EL EXPEDIENTE DEL NIÑO
  if (state.currentUser && state.currentUser.role === 'child') {
    const sessionRecord = {
      id: 'sess_' + Date.now(),
      timestamp: new Date().toLocaleString(),
      dateShort: new Date().toLocaleDateString(),
      rpm: analysis.rpm,
      hz: analysis.hz,
      status: analysis.alertaActiva ? 'TAQUIPNEA_ANSIEDAD' : 'NORMAL',
      duration: effDuration,
      times: analysis.times,
      rmsSmooth: analysis.rmsSmooth,
      peakIndices: analysis.peakIndices,
      notes: sourceNote
    };
    DB.saveSession(state.currentUser.id, sessionRecord);
  }

  // EXPERIENCIA EXCLUSIVA DEL NIÑO (BIOFEEDBACK LÚDICO)
  if (analysis.alertaActiva) {
    state.breathingCancelled = false;
    setAvatarState('inflated');
    setGuidedGameButtons(true);
    const msg = "¡Oh no! Sentí que tu respiración va un poquito rápida y me inflé como un globo gigante 🎈. ¡Mira cómo me llené de aire! Vamos a respirar juntos despacito para desinflarme. Sigue el círculo conmigo...";
    speakAvatar(msg, () => {
      if (state.breathingCancelled) return;
      // Esperar 500ms después de que termine de hablar antes de iniciar el ejercicio de respiración
      state.breathingDelayTimer = setTimeout(() => {
        state.breathingDelayTimer = null;
        if (state.breathingCancelled) return;
        startGuidedBreathingBiofeedback();
      }, 500);
    }, 'inflado');
  } else {
    setAvatarState('happy');
    const msg = "¡Qué bien! Tu respiración está en un ritmo genial y muy tranquilo 🌈. ¡Hiciste un trabajo fantástico!";
    speakAvatar(msg, null, 'tranquilo');
    triggerConfetti();
  }
}

// ============================================================================
// ALGORITMO DSP DE RESPIRACIÓN (BUTTERWORTH 0.4 HZ)
// ============================================================================
function analyzeRespirationDSP(y, sr, duration) {
  const cutoff = 0.4;
  const minDistanceSec = 1.5;

  const frameLength = Math.max(256, Math.floor(sr * 0.064));
  const hopLength = Math.max(64, Math.floor(frameLength / 4));

  const rms = [];
  const times = [];

  for (let i = 0; i + frameLength <= y.length; i += hopLength) {
    let sumSquares = 0;
    for (let j = 0; j < frameLength; j++) {
      const val = y[i + j];
      sumSquares += val * val;
    }
    rms.push(Math.sqrt(sumSquares / frameLength));
    times.push((i + frameLength / 2) / sr);
  }

  const fsRms = rms.length / duration;
  const rmsSmooth = butterworthLowpassFilter(rms, cutoff, fsRms, 4);

  const meanRms = rmsSmooth.reduce((a, b) => a + b, 0) / rmsSmooth.length;
  const stdRms = Math.sqrt(rmsSmooth.map(x => Math.pow(x - meanRms, 2)).reduce((a, b) => a + b, 0) / rmsSmooth.length);
  const minProminence = stdRms * 0.3;
  const minPeakDistanceSamples = Math.max(1, Math.floor(fsRms * minDistanceSec));

  const peakIndices = findPeaks(rmsSmooth, minPeakDistanceSamples, minProminence);

  const durationMinutes = duration / 60;
  let rpm = 0;
  if (durationMinutes > 0) {
    rpm = peakIndices.length / durationMinutes;
  }
  const hz = rpm / 60.0;
  const alertaActiva = (rpm < 18 || rpm > 30) && rpm > 0;

  return {
    times,
    rmsSmooth,
    peakIndices,
    rpm: parseFloat(rpm.toFixed(1)),
    hz: parseFloat(hz.toFixed(2)),
    alertaActiva
  };
}

function butterworthLowpassFilter(data, cutoff, fs, order = 4) {
  if (data.length < 4) return data;
  const nSections = order / 2;
  let filtered = [...data];

  const nyquist = 0.5 * fs;
  const normCutoff = Math.min(0.49, Math.max(0.001, cutoff / nyquist));
  const omega = Math.tan((Math.PI * normCutoff) / 2);

  for (let s = 0; s < nSections; s++) {
    const theta = (Math.PI * (2 * s + 1)) / (2 * order);
    const Q = 1.0 / (2.0 * Math.sin(theta));

    const norm = 1 + omega / Q + omega * omega;
    const b0 = (omega * omega) / norm;
    const b1 = (2 * b0);
    const b2 = b0;
    const a1 = (2 * (omega * omega - 1)) / norm;
    const a2 = (1 - omega / Q + omega * omega) / norm;

    filtered = applyBiquad(filtered, b0, b1, b2, a1, a2);
    filtered.reverse();
    filtered = applyBiquad(filtered, b0, b1, b2, a1, a2);
    filtered.reverse();
  }
  return filtered;
}

function applyBiquad(x, b0, b1, b2, a1, a2) {
  const y = new Float64Array(x.length);
  let x1 = x[0], x2 = x[0];
  let y1 = x[0], y2 = x[0];

  for (let i = 0; i < x.length; i++) {
    const x0 = x[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    y[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return Array.from(y);
}

function findPeaks(data, minDistance, minProminence) {
  const peaks = [];
  const n = data.length;
  for (let i = 1; i < n - 1; i++) {
    if (data[i] > data[i - 1] && data[i] > data[i + 1]) {
      if (peaks.length === 0 || (i - peaks[peaks.length - 1]) >= minDistance) {
        let leftMin = data[i], rightMin = data[i];
        for (let l = Math.max(0, i - minDistance); l <= i; l++) {
          if (data[l] < leftMin) leftMin = data[l];
        }
        for (let r = i; r <= Math.min(n - 1, i + minDistance); r++) {
          if (data[r] < rightMin) rightMin = data[r];
        }
        if ((data[i] - Math.max(leftMin, rightMin)) >= minProminence) {
          peaks.push(i);
        }
      }
    }
  }
  return peaks;
}

// CONTROL VISUAL DEL AVATAR (SOPORTA OSITO, PINGÜINO, PUERQUITO, RANITA Y VAQUITA)
function setAvatarState(mode) {
  const activeGroup = getActiveAvatarGroup();
  const bellies = activeGroup ? activeGroup.querySelectorAll('.avatar-belly') : [DOM.bearBelly];
  const cheeks = activeGroup ? activeGroup.querySelectorAll('.avatar-cheek') : [DOM.cheekLeft, DOM.cheekRight];
  const sweats = activeGroup ? activeGroup.querySelectorAll('.avatar-sweat') : [DOM.sweatDrops];
  const mouth = activeGroup ? activeGroup.querySelector('.avatar-mouth') : DOM.bearMouth;

  if (mode === 'inflated') {
    DOM.bearSvg.classList.add('avatar-inflated');
    bellies.forEach(el => el && el.classList.add('belly-inflated'));
    cheeks.forEach(el => el && el.classList.add('cheeks-inflated'));
    sweats.forEach(el => { if (el) el.style.opacity = '1'; });
    if (mouth) {
      mouth.setAttribute('d', mouth.getAttribute('data-mouth-inflated') || 'M142 160 Q150 148 158 160');
    }
    DOM.avatarHalo.className = "absolute inset-0 rounded-full bg-rose-300/50 blur-2xl transition-all duration-700 scale-125";
    DOM.deflateProgressContainer.classList.remove('hidden');
    state.deflateLevel = 100;
    updateDeflateUI(100);
  } else if (mode === 'happy' || mode === 'normal') {
    DOM.bearSvg.classList.remove('avatar-inflated');
    DOM.bearSvg.style.transform = '';
    bellies.forEach(el => el && el.classList.remove('belly-inflated'));
    cheeks.forEach(el => el && el.classList.remove('cheeks-inflated'));
    sweats.forEach(el => { if (el) el.style.opacity = '0'; });
    if (mouth) {
      mouth.setAttribute('d', mouth.getAttribute('data-mouth-closed') || 'M142 153 Q150 164 158 153');
    }
    DOM.avatarHalo.className = "absolute inset-0 rounded-full bg-emerald-200/50 blur-2xl transition-all duration-700 scale-100";
    DOM.deflateProgressContainer.classList.add('hidden');
    DOM.breathingPacer.classList.add('opacity-0', 'pointer-events-none');
    DOM.breathingPacer.classList.remove('opacity-100');
    DOM.breathingPacer.style.opacity = '0';
  }
}

function updateDeflateUI(percent) {
  DOM.deflatePercent.textContent = `${percent}% (${percent > 0 ? 'Aire acumulado' : '¡Completamente desinflado!'})`;
  DOM.deflateBar.style.width = `${percent}%`;
  const scale = 1 + (percent / 100) * 0.28;
  DOM.bearSvg.style.transform = `scale(${scale})`;
}

function setGuidedGameButtons(isGuidedActive) {
  if (isGuidedActive) {
    if (DOM.btnGrounding) DOM.btnGrounding.classList.add('hidden');
    if (DOM.btnRecord) DOM.btnRecord.classList.add('hidden');
    if (DOM.btnStopBreathingGame) DOM.btnStopBreathingGame.classList.remove('hidden');
  } else {
    if (DOM.btnStopBreathingGame) DOM.btnStopBreathingGame.classList.add('hidden');
    if (DOM.btnGrounding) DOM.btnGrounding.classList.remove('hidden');
    if (DOM.btnRecord) DOM.btnRecord.classList.remove('hidden');
  }
}

function stopGuidedBreathingBiofeedback(silent = false) {
  state.breathingCancelled = true;
  state.isBreathingActive = false;

  if (state.breathingDelayTimer) {
    clearTimeout(state.breathingDelayTimer);
    state.breathingDelayTimer = null;
  }
  if (Array.isArray(state.breathingTimeouts) && state.breathingTimeouts.length > 0) {
    state.breathingTimeouts.forEach(t => clearTimeout(t));
    state.breathingTimeouts = [];
  }

  if (state.activeAudioElement) {
    try {
      state.activeAudioElement.pause();
      state.activeAudioElement.currentTime = 0;
    } catch (e) {}
    state.activeAudioElement = null;
  }
  stopAvatarMouthAnimation();

  if (DOM.pacerCircle) {
    DOM.pacerCircle.className = "w-44 h-44 rounded-full border-4 flex flex-col items-center justify-center";
  }

  setAvatarState('normal');
  setGuidedGameButtons(false);

  if (!silent && DOM.avatarDialogue) {
    const msg = "¡Listo! Detuvimos la actividad. Cuando quieras podemos volver a jugar o platicar.";
    DOM.avatarDialogue.textContent = msg;
    state.lastSpokenText = msg;
  }
}

function startGuidedBreathingBiofeedback() {
  if (state.isBreathingActive) return;
  state.breathingCancelled = false;
  state.isBreathingActive = true;
  state.breathingTimeouts = [];

  setGuidedGameButtons(true);

  DOM.breathingPacer.classList.remove('opacity-0', 'pointer-events-none');
  DOM.breathingPacer.classList.add('opacity-100');
  DOM.breathingPacer.style.opacity = '1';

  let currentCycle = 0;
  const totalCycles = 4;
  state.deflateLevel = 100;

  function scheduleStep(fn, delay) {
    const id = setTimeout(() => {
      if (state.breathingCancelled || !state.isBreathingActive) return;
      fn();
    }, delay);
    state.breathingTimeouts.push(id);
  }

  function runCycle() {
    if (state.breathingCancelled || !state.isBreathingActive) return;

    if (currentCycle >= totalCycles) {
      state.isBreathingActive = false;
      state.breathingTimeouts = [];
      updateDeflateUI(0);
      setAvatarState('happy');
      setGuidedGameButtons(false);

      speakAvatar("¡Yupi! ¡Me desinflaste por completo! 🧸✨ Tu respiración y tu cuerpo ahora están tranquilos y en paz. ¡Eres el mejor compañero!", () => {
        triggerConfetti();
      }, 'desinflado');
      return;
    }

    currentCycle++;

    // Inhala 4s
    DOM.pacerCircle.className = "w-44 h-44 rounded-full border-4 flex flex-col items-center justify-center pacer-inhale";
    DOM.pacerAction.textContent = "INHALA ⬆️";
    DOM.pacerAction.className = "font-['Fredoka'] font-bold text-xl text-indigo-700";
    DOM.pacerTimer.textContent = "Tomando aire...";
    playTone(523.25, 'sine', 3.5);

    scheduleStep(() => {
      // Sostén 2s
      DOM.pacerCircle.className = "w-44 h-44 rounded-full border-4 flex flex-col items-center justify-center pacer-hold";
      DOM.pacerAction.textContent = "SOSTÉN ⏸️";
      DOM.pacerAction.className = "font-['Fredoka'] font-bold text-xl text-amber-600";
      DOM.pacerTimer.textContent = "Un momentito...";

      scheduleStep(() => {
        // Exhala 4s
        DOM.pacerCircle.className = "w-44 h-44 rounded-full border-4 flex flex-col items-center justify-center pacer-exhale";
        DOM.pacerAction.textContent = "EXHALA ⬇️";
        DOM.pacerAction.className = "font-['Fredoka'] font-bold text-xl text-emerald-600";
        DOM.pacerTimer.textContent = "Soltando suavemente...";
        playTone(392.00, 'sine', 3.5);

        const targetPercent = Math.max(0, 100 - (currentCycle * 25));
        updateDeflateUI(targetPercent);

        scheduleStep(() => {
          runCycle();
        }, 4000);
      }, 2000);
    }, 4000);
  }

  runCycle();
}

// ============================================================================
// GRÁFICAS DEL DOCTOR (CHART.JS)
// ============================================================================
function initCharts() {
  const ctxEnv = document.getElementById('chartEnvelope').getContext('2d');
  state.envelopeChart = new Chart(ctxEnv, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Envolvente Respiratoria (RMS Filtrado)',
          data: [],
          borderColor: '#0077b6',
          backgroundColor: 'rgba(0, 119, 182, 0.1)',
          borderWidth: 2.5,
          tension: 0.3,
          fill: true,
          pointRadius: 0
        },
        {
          label: 'Respiraciones Detectadas (Picos)',
          data: [],
          borderColor: '#ef4444',
          backgroundColor: '#ef4444',
          pointRadius: 6,
          pointHoverRadius: 8,
          showLine: false,
          type: 'scatter'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          title: { display: true, text: 'Tiempo (segundos)', color: '#94a3b8', font: { size: 10 } },
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { size: 9 } }
        },
        y: {
          title: { display: true, text: 'Energía', color: '#94a3b8', font: { size: 10 } },
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { size: 9 } }
        }
      },
      plugins: {
        legend: { labels: { color: '#cbd5e1', font: { size: 10 } }, position: 'top' }
      }
    }
  });

  const ctxWave = document.getElementById('chartWaveform').getContext('2d');
  state.waveformChart = new Chart(ctxWave, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Amplitud de Onda',
        data: [],
        borderColor: '#38bdf8',
        borderWidth: 1,
        tension: 0,
        pointRadius: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      scales: { x: { display: false }, y: { display: false, min: -1, max: 1 } },
      plugins: { legend: { display: false } }
    }
  });
}

function updateCharts(times, rmsSmooth, peakIndices, duration) {
  if (DOM.chartPlaceholder) DOM.chartPlaceholder.style.display = 'none';
  if (DOM.wavePlaceholder) DOM.wavePlaceholder.style.display = 'none';

  const step = Math.max(1, Math.floor(times.length / 250));
  const labels = [];
  const envelopeData = [];

  for (let i = 0; i < times.length; i += step) {
    labels.push(times[i].toFixed(1) + 's');
    envelopeData.push(rmsSmooth[i]);
  }

  const peaksScatter = peakIndices.map(idx => ({
    x: (times[idx] ? times[idx].toFixed(1) + 's' : '0s'),
    y: rmsSmooth[idx] || 0
  }));

  state.envelopeChart.data.labels = labels;
  state.envelopeChart.data.datasets[0].data = envelopeData;
  state.envelopeChart.data.datasets[1].data = peaksScatter;
  state.envelopeChart.update();

  // Waveform simulado a partir de la envolvente para visualización médica
  const waveLabels = [];
  const waveData = [];
  for (let i = 0; i < 200; i++) {
    waveLabels.push('');
    const t = (i / 200) * duration;
    const amp = Math.sin(2 * Math.PI * 4 * t) * (rmsSmooth[Math.floor((i / 200) * rmsSmooth.length)] || 0.2);
    waveData.push(amp);
  }
  state.waveformChart.data.labels = waveLabels;
  state.waveformChart.data.datasets[0].data = waveData;
  state.waveformChart.update();
}

function resetChartsPlaceholder() {
  if (DOM.chartPlaceholder) DOM.chartPlaceholder.style.display = 'flex';
  if (DOM.wavePlaceholder) DOM.wavePlaceholder.style.display = 'flex';
  state.envelopeChart.data.labels = [];
  state.envelopeChart.data.datasets[0].data = [];
  state.envelopeChart.data.datasets[1].data = [];
  state.envelopeChart.update();
  state.waveformChart.data.labels = [];
  state.waveformChart.data.datasets[0].data = [];
  state.waveformChart.update();
}

function triggerConfetti() {
  if (typeof confetti === 'function') {
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
  }
}
