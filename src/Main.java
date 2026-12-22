/**
 * AutoBuild - Automated Java Application Build and Deployment
 * Using Jenkins, GitHub, and Docker.
 *
 * When run locally: prints the status banner and exits with code 0.
 * When run inside Docker (AUTOBUILD_KEEP_ALIVE=true): prints and flushes the
 * banner immediately, then stays alive so `docker ps` shows the container Up
 * until `docker stop` is called.
 */
public class Main {

    public static void main(String[] args) {
        System.out.println("Welcome to AutoBuild DevOps Project!");
        System.out.println();
        System.out.println("Application: AutoBuild");
        System.out.println("Status: Successfully Running");
        System.out.println("Deployment: Docker Container");
        System.out.flush();

        // Keep the container alive when deployed in Docker so `docker ps` shows it running.
        String keepAlive = System.getenv("AUTOBUILD_KEEP_ALIVE");
        if ("true".equalsIgnoreCase(keepAlive)) {
            final Thread mainThread = Thread.currentThread();
            Runtime.getRuntime().addShutdownHook(new Thread(() -> {
                System.out.println("AutoBuild container is shutting down gracefully...");
                System.out.flush();
                mainThread.interrupt();
            }));

            try {
                while (!Thread.currentThread().isInterrupted()) {
                    Thread.sleep(60_000);
                }
            } catch (InterruptedException ignored) {
                // Graceful stop requested by `docker stop`
            }
        }
    }
}
