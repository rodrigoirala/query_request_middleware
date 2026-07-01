const aRetry = require('async-retry');

const retry = ( httpReqFn, authHeaderFn, apiClient ) => async ( msgBody, msgQueryParams, msgPathParams)  =>   { 
  try{

    //intenta el envío 5 veces en modo exponential backoff
    return await aRetry(
      async (bail) => {
        try{
          const res = await httpReqFn( msgBody, msgQueryParams, msgPathParams);
          return res.data;
        } catch ( e ){
          if (e.status == 401 || e.status == 403) {
            try{
              const authHeaders = await authHeaderFn( true );
              const apiClientOptions = {
                responseType: 'json', 
                withCredentials: true, 
                headers: authHeaders.data.authHeaders
              };
              apiClient.createClient( apiClientOptions );
            } catch( e ){ 
              //in case of error getting token avoid the backoff retry
              bail( e );
            } 
            throw e;
          }
          if (e.status != 408 && e.status != 504) {
            //in case of non timeout related error avoid the backoff retry
            bail( e );
          } else {
            throw e;
          }
        }
      },
      {retries: 3}
    );
  } catch( e ){
    console.log("Error getting response from " + httpReqFn);
    console.log(e);
    throw e;
  }
}

module.exports = retry;