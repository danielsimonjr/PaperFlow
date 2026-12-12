import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const policy = vi.hoisted(() => ({ value: { isLocked: false, source: 'Group Policy' } }));
vi.mock('@stores/enterprisePolicyStore', () => ({
  usePolicyValue: () => policy.value,
}));

import { LockedSettingWrapper } from '@components/enterprise/LockedSettingBadge';

describe('LockedSettingWrapper', () => {
  beforeEach(() => {
    policy.value = { isLocked: false, source: 'Group Policy' };
  });

  it('makes a locked control inert, so keyboard input cannot reach it', () => {
    policy.value = { isLocked: true, source: 'Group Policy' };
    render(
      <LockedSettingWrapper category="general" settingKey="theme">
        <input aria-label="Theme" />
      </LockedSettingWrapper>
    );
    expect(screen.getByLabelText('Theme').closest('[inert]')).not.toBeNull();
  });

  it('leaves an unlocked control operable', () => {
    render(
      <LockedSettingWrapper category="general" settingKey="theme">
        <input aria-label="Theme" />
      </LockedSettingWrapper>
    );
    expect(screen.getByLabelText('Theme').closest('[inert]')).toBeNull();
  });
});
