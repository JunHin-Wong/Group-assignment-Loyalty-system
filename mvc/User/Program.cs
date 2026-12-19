using LoyaltySystem.User.Services;

var builder = WebApplication.CreateBuilder(args);

// Load gitignored local secrets (LoyaltyApi:UserName and LoyaltyApi:Password).
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);

// Add MVC controllers & views, memory cache, and customer login session.
builder.Services.AddControllersWithViews();
builder.Services.AddMemoryCache();
builder.Services.AddDistributedMemoryCache();
builder.Services.AddSession(options =>
{
    options.IdleTimeout = TimeSpan.FromMinutes(60);
    options.Cookie.HttpOnly = true;
    options.Cookie.IsEssential = true;
});

// Register JWT token service + DelegatingHandler + typed HttpClient for the shared API.
builder.Services.AddHttpClient();
builder.Services.AddSingleton<JwtTokenService>();
builder.Services.AddTransient<JwtAuthHandler>();

builder.Services.AddHttpClient<LoyaltyApiService>((sp, client) =>
{
    IConfiguration config = sp.GetRequiredService<IConfiguration>();
    string baseUrl = config["LoyaltyApi:BaseUrl"] ?? "https://xcodeappapi.xcode.com.my";
    client.BaseAddress = new Uri(baseUrl);
})
.AddHttpMessageHandler<JwtAuthHandler>();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseRouting();
app.UseSession();
app.UseAuthorization();

app.MapStaticAssets();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Account}/{action=Login}/{id?}")
    .WithStaticAssets();

app.Run();
