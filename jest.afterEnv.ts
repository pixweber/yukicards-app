// Runs after the test framework is installed (setupFilesAfterEnv): resets app-wide stores between tests.
import { clearToasts } from '@/features/feedback/toast';

afterEach(() => {
    clearToasts();
});
