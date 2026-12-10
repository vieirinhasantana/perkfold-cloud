import type { User, Workspace } from '#lib/domain/types.ts';

declare global {
	namespace App {
		interface Locals {
			user: User | null;
			workspace: Workspace | null;
		}
	}
}

export {};
