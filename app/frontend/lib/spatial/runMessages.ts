// R11.1 turning an answer from /api/runs into words for the /live page

// RUN MESSAGES ---------------------------------------------------------------

/**  R11.1 returns the message shown under start / stop run when /api/runs says no */

export function runProblemMessage(runAction: string, httpStatus: number, serverReason: string | undefined): string {
    // runAction is start/stop

    if (httpStatus === 401) {

        return "Sign in to " + runAction + " a run.";

    }

    if (httpStatus === 403) {

        return "Your account needs to be a developer, operator, or administrator role to " + runAction + " a run.";
        // you are signed in, but your account is just a visitor"
    
    }

    if (httpStatus === 409 && runAction === "start") {

        return "A run is already in progress. Stop it before starting a new one.";
        // onne active run at a time per phone
    }

    if (serverReason !== undefined && serverReason !== "") {

        return "Could not " + runAction + " the run: " + serverReason;
        // show the server's reason for failure

    }

    return "Could not " + runAction + " the run (error " + httpStatus + ").";
    // the server did not give a reason for failure

}

// RUN MESSAGES ---------------------------------------------------------------