// Native (PC) build of the Vircon32 rules, for fast comparison with the JavaScript.
// Built by rom/tests/run-rules-test.ps1 with MSVC: cl /TP /DBV_NATIVE ...
// Usage: rules_native.exe <games> [full] [first]
#include <stdlib.h>
#include <string.h>
#include "../src/rules/trace.h"

int main( int argc, char** argv )
{
    int games = 20, first = 0;
    if( argc > 1 ) games = atoi( argv[ 1 ] );
    trace_full = argc > 2 && strcmp( argv[ 2 ], "full" ) == 0;
    if( argc > 3 ) first = atoi( argv[ 3 ] );
    trace_print = true;
    build_box();

    for( int i = first; i < first + games; i++ )
    {
        int h = run_traced_game( i );
        printf( "H %d %d\n", i, h );
    }
    return 0;
}
