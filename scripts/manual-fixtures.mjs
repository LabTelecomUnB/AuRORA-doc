// Dados fictícios para fotografar a interface real sem conectar a equipamentos.
export const now = '2026-11-09T15:00:00Z';
const at = (minutes) => new Date(Date.parse(now) + minutes * 60_000).toISOString();
export const admin = {
  id: 1,
  name: 'Administração Demo',
  email: 'admin@aurora.example',
  role: 'admin',
};
const operator = { id: 2, name: 'Operação Demo', email: 'operacao@aurora.example', role: 'normal' };
const axis = (position) => ({
  position: String(position),
  target_position: String(position),
  braking_position: String(position),
  velocity: '0',
  target_velocity: '0.25',
  state_machine: 0,
  motor_enabled: true,
  moving: false,
  direction: 'clockwise',
  target_direction: 'clockwise',
  accelerating: false,
  decelerating: false,
  braking_ramp: false,
  out_of_sync: false,
  driver_alarm: false,
  minimum_limit: false,
  maximum_limit: false,
});
const telemetry = () => ({
  timestamp: now,
  controller: {
    mode: 'absolute',
    trajectory: 'completed',
    free_trajectory_points: 1000,
    out_of_sync: false,
    driver_alarm: false,
    limit_switch: false,
    storage_error: false,
  },
  azimuth: axis(124.3),
  elevation: axis(45),
  supply_voltage: { minimum: '23.8', maximum: '24.1', average: '24' },
  firmware_version: 3,
});
export const antennas = Array.from({ length: 6 }, (_, i) => ({
  id: i + 1,
  name: `Antena ${String(i + 1).padStart(2, '0')}`,
  slave_id: i + 1,
  latitude: '-15.990206',
  longitude: '-48.043589',
  altitude_m: '1213',
  is_blocked: i === 2,
  operational_status: i === 1 ? 'busy' : i === 3 ? 'fault' : i === 4 ? 'unavailable' : 'available',
  display_status:
    i === 2
      ? 'blocked'
      : i === 1
        ? 'busy'
        : i === 3
          ? 'fault'
          : i === 4
            ? 'unavailable'
            : 'available',
  is_stale: i === 4,
  last_observed_at: i === 4 ? at(-10) : now,
  active_faults:
    i === 3
      ? [
          {
            code: 'driver_alarm',
            axis: 'azimuth',
            observed_position: '124.3',
            expected_position: '124.3',
          },
        ]
      : [],
  telemetry: telemetry(),
  clock_skew_seconds: 0,
  clock_synchronized: true,
  created_at: at(-1440),
  updated_at: now,
}));
antennas[1].telemetry.controller.mode = 'tracking';
antennas[1].telemetry.controller.trajectory = 'running';
antennas[1].telemetry.azimuth.moving = true;
antennas[1].telemetry.azimuth.velocity = '0.20';
antennas[1].telemetry.azimuth.target_position = '240';
antennas[3].telemetry.azimuth.driver_alarm = true;
antennas[3].telemetry.controller.driver_alarm = true;
export const satellites = [
  { id: 1, name: 'CBERS 4A', norad_catalog_id: 44883, orbit_type: 'LEO', enabled: true },
  { id: 2, name: 'ISS (ZARYA)', norad_catalog_id: 25544, orbit_type: 'LEO', enabled: true },
  { id: 3, name: 'NOAA 19', norad_catalog_id: 33591, orbit_type: 'LEO', enabled: false },
].map((s) => ({ ...s, created_at: at(-1440), updated_at: now }));
function points(start, duration = 9) {
  return Array.from({ length: 37 }, (_, i) => ({
    instant: new Date(Date.parse(start) + (i / 36) * duration * 60_000).toISOString(),
    azimuth: (200 + (i / 36) * 140).toFixed(2),
    elevation: (5 + Math.sin((i / 36) * Math.PI) * 57).toFixed(2),
  }));
}
const passPoints = points(at(30));
export const pass = {
  window_start: at(30),
  window_end: at(39),
  culmination: at(34.5),
  max_elevation_deg: '62',
  minimum_elevation_deg: '5',
  points: passPoints.map((p, i) => ({
    instant: p.instant,
    pointing: {
      azimuth_deg: p.azimuth,
      elevation_deg: p.elevation,
      range_km: 850 + Math.abs(i - 18) * 40,
    },
    position: { latitude_deg: -48 + i * 1.65, longitude_deg: -70 + i * 1.3, altitude_m: 628000 },
  })),
  orbit_track: Array.from({ length: 101 }, (_, i) => ({
    latitude_deg: Math.sin((i / 100) * Math.PI * 2) * 75,
    longitude_deg: -180 + i * 3.6,
    altitude_m: 628000,
  })),
};
const session = (id, antennaId, satelliteId, status, start, end) => ({
  id,
  antenna_id: antennaId,
  satellite_id: satelliteId,
  status,
  command_id: status === 'scheduled' ? null : '00000000-0000-4000-8000-000000000001',
  window_start: at(start),
  window_end: at(end),
  created_at: at(-60),
  started_at: status === 'scheduled' ? null : at(start),
  finished_at: status === 'completed' ? at(end) : null,
  failure_code: null,
});
export const sessions = [
  session('00000000-0000-4000-8000-000000000001', 2, 1, 'running', -4, 5),
  session('00000000-0000-4000-8000-000000000002', 1, 2, 'scheduled', 60, 69),
  session('00000000-0000-4000-8000-000000000003', 6, 1, 'completed', -40, -31),
];
const command = (type, overrides = {}) => ({
  id: '00000000-0000-4000-8000-000000000010',
  antenna_id: 1,
  type,
  status: 'succeeded',
  parameters: { azimuth: '124.3', elevation: '45' },
  actor: operator,
  failure_code: null,
  requested_at: at(-12),
  attempted_at: at(-12),
  deadline_at: at(-11),
  finished_at: at(-11),
  ...overrides,
});
const commands = [
  command('move_polar'),
  command('set_clock', {
    id: '00000000-0000-4000-8000-000000000011',
    parameters: {},
    requested_at: at(-18),
  }),
  command('calibrate_position', {
    id: '00000000-0000-4000-8000-000000000012',
    parameters: { azimuth: '110', elevation: '30' },
    requested_at: at(-25),
    actor: admin,
  }),
];
const origin = (commandId, commandType, actor) => ({
  command_id: commandId,
  command_type: commandType,
  actor,
});
const positionSample = (id, minutes, azimuth, elevation, sampleOrigin = null) => ({
  id,
  antenna_id: 1,
  azimuth: azimuth.toFixed(4),
  elevation: elevation.toFixed(4),
  observed_at: at(minutes),
  origin: sampleOrigin,
});
// Passagem rastreada, movimento manual, calibração e o apontamento listado em Atividade.
const positions = (() => {
  const steps = (count, start, minutes, from, to, sampleOrigin, arc = 0) =>
    Array.from({ length: count + 1 }, (_, i) => {
      const f = i / count;
      return [
        start + f * minutes,
        from[0] + (to[0] - from[0]) * f,
        from[1] + (to[1] - from[1]) * f + arc * Math.sin(Math.PI * f),
        sampleOrigin,
      ];
    });
  const pass = origin('00000000-0000-4000-8000-000000000020', 'follow_trajectory', operator);
  const manual = origin('00000000-0000-4000-8000-000000000021', 'move_polar', operator);
  const calibration = origin(commands[2].id, 'calibrate_position', admin);
  const pointing = origin(commands[0].id, 'move_polar', operator);
  return [
    [-420, 180, 10, null],
    ...steps(48, -255, 12, [200, 5], [340, 5], pass, 57),
    ...steps(12, -100, 3, [340, 5], [109.6, 29.7], manual),
    [-25, 110, 30, calibration],
    ...steps(10, -12, 1, [110, 30], [124.3, 45], pointing),
  ].map(([minutes, azimuth, elevation, sampleOrigin], i) =>
    positionSample(i + 1, minutes, azimuth, elevation, sampleOrigin),
  );
})();
const axisConfig = {
  minimum_position: '0',
  maximum_position: '359.99',
  minimum_velocity: '0.0011',
  maximum_velocity: '0.2813',
  acceleration: '1',
  deceleration: '1',
  pulses_per_revolution: 1600,
  gear_ratio: 10000,
};
const configuration = {
  slave_id: 1,
  baud_rate_bps: 115200,
  azimuth: axisConfig,
  elevation: { ...axisConfig, maximum_position: '90' },
  voltage_calibration: '1',
};
const users = [
  admin,
  operator,
  { id: 3, name: 'Pesquisa Demo', email: 'pesquisa@aurora.example', role: 'normal' },
].map((u, i) => ({ ...u, is_active: i !== 2, created_at: at(-1440), updated_at: now }));
const audit = [
  {
    id: 1,
    occurred_at: at(-5),
    action: 'antenna.blocked',
    result: 'success',
    actor: { type: 'user', id: '1', name: admin.name },
    resource_type: 'antenna',
    resource_id: '3',
    changes: { is_blocked: { before: false, after: true } },
    metadata: { reason: 'Inspeção preventiva do conjunto mecânico.' },
    request_id: 'demo-0001',
  },
  {
    id: 2,
    occurred_at: at(-12),
    action: 'antenna.command.requested',
    result: 'success',
    actor: { type: 'user', id: '2', name: operator.name },
    resource_type: 'antenna',
    resource_id: '1',
    changes: {},
    metadata: { command_type: 'move_polar' },
    request_id: 'demo-0002',
  },
  {
    id: 3,
    occurred_at: at(-20),
    action: 'user.updated',
    result: 'success',
    actor: { type: 'user', id: '1', name: admin.name },
    resource_type: 'user',
    resource_id: '3',
    changes: { is_active: { before: true, after: false } },
    metadata: {},
    request_id: 'demo-0003',
  },
];
export const state = { authenticated: true, pending: false, warning: false };
export function response(method, path, query) {
  const page = (items) => ({
    items,
    total: items.length,
    page: 1,
    size: Number(query.get('size') || 20),
  });
  if (path === '/users/me') return state.authenticated ? admin : null;
  if (path === '/auth/session' || path === '/auth/session/extend')
    return { idle_expires_in: state.warning ? 50 : 1800, absolute_expires_in: 28800 };
  if (path === '/auth/login') {
    state.authenticated = true;
    return { message: 'ok' };
  }
  if (path.startsWith('/auth/password-reset')) return { message: 'ok' };
  if (path === '/users') return page(users);
  if (/^\/users\/\d+$/.test(path)) return users.find((u) => u.id === Number(path.split('/')[2]));
  if (path === '/satellites/catalog-search')
    return {
      truncated: false,
      items: [
        {
          norad_catalog_id: 43013,
          name: 'NOAA 20',
          object_type: 'payload',
          operational_status: 'operational',
          owner: 'US',
          launch_date: '2017-11-18',
          decay_date: null,
          period_minutes: 101.4,
          registered_satellite_id: null,
          unavailable_reason: null,
        },
      ],
    };
  if (path === '/satellites')
    return page(
      satellites.filter(
        (s) => !query.has('enabled') || s.enabled === (query.get('enabled') === 'true'),
      ),
    );
  if (/^\/satellites\/\d+$/.test(path))
    return satellites.find((s) => s.id === Number(path.split('/')[2]));
  if (path === '/antennas') {
    let list = antennas;
    if (query.has('status'))
      list = list.filter((a) => a.operational_status === query.get('status'));
    if (query.has('blocked'))
      list = list.filter((a) => a.is_blocked === (query.get('blocked') === 'true'));
    if (query.get('search'))
      list = list.filter((a) => a.name.toLowerCase().includes(query.get('search').toLowerCase()));
    return page(list);
  }
  const antennaId = Number(path.split('/')[2]);
  if (/^\/antennas\/\d+$/.test(path)) return antennas.find((a) => a.id === antennaId);
  if (path.endsWith('/configuration')) return { ...configuration, slave_id: antennaId };
  if (path.endsWith('/commands/last-calibration'))
    return { command: commands[2], recommended: false };
  if (path.endsWith('/commands/last-movement')) return { command: commands[0] };
  if (path.endsWith('/commands')) return page(commands);
  if (path.endsWith('/faults')) return page([]);
  if (path.endsWith('/positions/latest')) {
    const before = Date.parse(query.get('before') ?? now);
    return positions.findLast((p) => Date.parse(p.observed_at) <= before) ?? null;
  }
  if (path.endsWith('/positions')) {
    const start = Date.parse(query.get('start'));
    const end = Date.parse(query.get('end'));
    const offset = Number(query.get('offset') ?? 0);
    return positions
      .filter((p) => Date.parse(p.observed_at) >= start && Date.parse(p.observed_at) <= end)
      .slice(offset, offset + Number(query.get('limit') ?? 100));
  }
  if (path.endsWith('/block'))
    return {
      block:
        antennaId === 3
          ? {
              antenna_id: 3,
              reason: 'Inspeção preventiva do conjunto mecânico.',
              blocked_by: admin,
              blocked_at: at(-5),
            }
          : null,
    };
  if (path.endsWith('/passes/next'))
    return { next_pass: { window_start: pass.window_start, window_end: pass.window_end } };
  if (path.endsWith('/passes'))
    return {
      satellite: satellites[Number(query.get('satellite_id') || 1) - 1] || satellites[0],
      orbital_data: { epoch: at(-60), fetched_at: at(-30) },
      passes: [pass],
    };
  if (path.endsWith('/tracking/preview'))
    return {
      satellite: satellites[0],
      plan: {
        window_start: pass.window_start,
        window_end: pass.window_end,
        point_interval_seconds: 15,
        max_elevation_deg: 62,
        points: passPoints,
      },
      issues: state.pending
        ? [
            { code: 'calibration_required', context: {}, blocks_scheduling: false },
            { code: 'schedule_conflict', context: {}, blocks_scheduling: true },
          ]
        : [],
      can_schedule: !state.pending,
    };
  if (/^\/antennas\/\d+\/tracking$/.test(path))
    return sessions.find((s) => s.antenna_id === antennaId && s.status === 'running') || null;
  if (path === '/tracking/sessions') return sessions;
  if (path.startsWith('/tracking/sessions/')) {
    const s = sessions.find((s) => s.id === path.split('/')[3]);
    return { ...s, actor: operator, points: points(s.window_start) };
  }
  if (path === '/weather/current')
    return {
      temperature_c: 26.4,
      relative_humidity_percent: 61,
      surface_pressure_hpa: 883.2,
      wind: { speed_kmh: 8.6, direction_deg: 120, gust_kmh: 14.2 },
      condition: 'cloudy',
      observed_at: now,
      fetched_at: now,
      is_stale: false,
      refresh_failed: false,
      reference_location: {
        latitude: -15.99,
        longitude: -48.04,
        latitude_deg: -15.99,
        longitude_deg: -48.04,
        altitude_m: 1213,
      },
    };
  if (path === '/audit/events') return page(audit);
  throw new Error(`Rota não prevista na captura: ${method} ${path}`);
}
