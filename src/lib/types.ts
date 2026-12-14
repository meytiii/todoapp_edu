export type ActionState = { error?: string; success?: string };
export type ActionFn = (state: ActionState, formData: FormData) => Promise<ActionState>;
